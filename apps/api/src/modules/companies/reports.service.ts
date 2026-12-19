import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  parseReportKey,
  tehranYmd,
  type CompanyReportDetail,
  type CompanyReportsView,
  type FileMeta,
  type StaffReportDetail,
  type StaffReportsView,
  type TaskAwaitingReview,
} from '@radar/contracts';
import type { z } from 'zod';
import type { reportReviewSchema, reportSaveSchema } from '@radar/contracts';
import { DomainEvents } from '../../core/events.js';
import { PrismaService } from '../../core/prisma.service.js';
import { ReportService, type ReportOwner } from '../acceleration/report.service.js';
import { TaskService } from '../acceleration/task.service.js';
import { AccessService } from '../access/access.service.js';
import { AuditService } from '../audit/audit.service.js';
import { reportOwners, reviewQueue, type EnrollmentRef } from './report-helpers.js';
import { CompanyRoadmapsService } from './roadmaps.service.js';

type Actor = { id: string; ip: string | null };

const key = (k: string) => {
  const p = parseReportKey(k);
  if (!p) throw new NotFoundException('این گزارش پیدا نشد.');
  return p;
};

/**
 * Periodic reports from the workspaces (6.1c, P-44): Coach › Monitoring › reports (Coach spec §3.4 D) and Company ›
 * «وظایف و گزارش‌دهی» › reports (Company spec §13.4 B). This module owns enrollments, members and the lifecycle
 * history, so it decides who may act and from which day reports are owed; the acceleration module owns the reports.
 */
@Injectable()
export class CompanyReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reports: ReportService,
    private readonly tasks: TaskService,
    private readonly roadmaps: CompanyRoadmapsService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly events: DomainEvents,
  ) {}

  async owners(enrollments: EnrollmentRef[]): Promise<ReportOwner[]> {
    return reportOwners(this.prisma, enrollments);
  }

  /** Task and report submissions waiting for a coach, oldest first, with company names. */
  async reviewQueue(programIds: string[], take = 8): Promise<{ items: TaskAwaitingReview[]; total: number }> {
    return reviewQueue(this.prisma, this.tasks, this.reports, programIds, take);
  }

  // ─── Coach ─────────────────────────────────────────────────────────────────

  private async coach(userId: string, companyId: string) {
    const { e, title } = await this.roadmaps.coachEnrollment(userId, companyId);
    const [owner] = await this.owners([e]);
    return { e, title, owner: owner!, graduated: e.subStatus === 'graduated' };
  }

  async staffList(userId: string, companyId: string): Promise<StaffReportsView> {
    const { e, title, owner, graduated } = await this.coach(userId, companyId);
    const l = await this.reports.list(owner);
    return { companyId, companyName: e.company.name, programTitle: title, graduated, reports: l.reports, counts: l.counts, upcoming: l.upcoming, configured: l.configured };
  }

  async staffDetail(userId: string, companyId: string, k: string): Promise<StaffReportDetail> {
    const { e, title, owner, graduated } = await this.coach(userId, companyId);
    const { activityId, dueOn } = key(k);
    const view = await this.reports.view(owner, activityId, dueOn);
    return { ...view, companyId, companyName: e.company.name, programTitle: title, editable: !graduated };
  }

  async review(actor: Actor, companyId: string, k: string, input: z.output<typeof reportReviewSchema>): Promise<StaffReportDetail> {
    const { owner, graduated } = await this.coach(actor.id, companyId);
    if (graduated) throw new BadRequestException('گزارش‌های شرکت فارغ‌التحصیل فقط‌خواندنی است.');
    const { activityId, dueOn } = key(k);
    const done = await this.reports.review(actor.id, owner, activityId, dueOn, input);
    await this.audit.record({ actorId: actor.id, action: 'report.reviewed', entityType: 'company', entityId: companyId, ip: actor.ip, data: { activityId, dueOn, title: done.title, submission: done.number, verdict: input.verdict } });
    await this.events.publish({ type: 'report.reviewed', actorId: actor.id, audience: { companyIds: [companyId] }, ref: { kind: 'report', id: activityId, companyId }, subject: done.title });
    return this.staffDetail(actor.id, companyId, k);
  }

  async staffFile(userId: string, companyId: string, k: string, fileId: string) {
    const { owner } = await this.coach(userId, companyId);
    const { activityId, dueOn } = key(k);
    return this.reports.openFile(owner, activityId, dueOn, fileId);
  }

  // ─── Company ───────────────────────────────────────────────────────────────

  private async companyOwner(userId: string) {
    const m = await this.prisma.client.companyMember.findFirst({ where: { userId, inviteStatus: 'active' }, orderBy: { createdAt: 'asc' } });
    if (!m) throw new ForbiddenException('شما عضو هیچ شرکتی نیستید.');
    const { ctx, enrollment } = await this.access.context(userId, 'company');
    const position = ctx.lifecycle ?? 'registered';
    if (!enrollment || (position !== 'participant' && position !== 'graduated')) throw new ForbiddenException('گزارش‌های دوره‌ای بعد از پذیرش در برنامه فعال می‌شوند.');
    const e = await this.prisma.client.enrollment.findUniqueOrThrow({ where: { id: enrollment.enrollmentId }, select: { id: true, companyId: true, programId: true, createdAt: true } });
    const [owner] = await this.owners([e]);
    return { owner: owner!, position, isOwner: m.memberRole === 'owner', programTitle: enrollment.programTitle ?? '—' };
  }

  async companyList(userId: string): Promise<CompanyReportsView> {
    const { owner, position, programTitle } = await this.companyOwner(userId);
    const l = await this.reports.list(owner);
    return { state: position === 'participant' ? 'active' : 'archived', programTitle, reports: l.reports, counts: l.counts, upcoming: l.upcoming };
  }

  async companyDetail(userId: string, k: string): Promise<CompanyReportDetail> {
    const { owner, position, isOwner, programTitle } = await this.companyOwner(userId);
    const { activityId, dueOn } = key(k);
    const view = await this.reports.view(owner, activityId, dueOn);
    const turn = view.status === 'not_started' || view.status === 'draft' || view.status === 'revision';
    const lockedReason = position !== 'participant' ? 'برنامه‌ی شما به پایان رسیده است؛ گزارش‌ها فقط برای مشاهده‌اند.' : turn && view.submitter === 'owner' && !isOwner ? 'این گزارش را فقط مالک حساب شرکت ارسال می‌کند.' : !view.form ? 'فرم این گزارش در دسترس نیست. با مدیر برنامه تماس بگیرید.' : null;
    return { ...view, canEdit: turn && !lockedReason, lockedReason: turn ? lockedReason : null, programTitle };
  }

  /** The member may write this report now: participant, and the owner when the activity asks for the owner. */
  private async writer(userId: string, activityId: string) {
    const o = await this.companyOwner(userId);
    if (o.position !== 'participant') throw new ForbiddenException('گزارش‌های شرکت فارغ‌التحصیل فقط‌خواندنی است.');
    if ((await this.reports.submitterOf(o.owner, activityId)) === 'owner' && !o.isOwner) throw new ForbiddenException('این گزارش را فقط مالک حساب شرکت ارسال می‌کند.');
    return o.owner;
  }

  async uploadFile(actor: Actor, k: string, input: { field: string; name: string; body: Buffer }): Promise<FileMeta> {
    const { activityId, dueOn } = key(k);
    const owner = await this.writer(actor.id, activityId);
    return this.reports.storeFile(owner, activityId, dueOn, { ...input, actorId: actor.id });
  }

  async save(actor: Actor, k: string, input: z.output<typeof reportSaveSchema>): Promise<CompanyReportDetail> {
    const { activityId, dueOn } = key(k);
    const owner = await this.writer(actor.id, activityId);
    await this.reports.save(owner, activityId, dueOn, input);
    return this.companyDetail(actor.id, k);
  }

  async submit(actor: Actor, k: string, input: z.output<typeof reportSaveSchema>): Promise<CompanyReportDetail> {
    const { activityId, dueOn } = key(k);
    const owner = await this.writer(actor.id, activityId);
    const done = await this.reports.submit(actor.id, owner, activityId, dueOn, input);
    await this.audit.record({ actorId: actor.id, action: 'report.submitted', entityType: 'company', entityId: owner.companyId, ip: actor.ip, data: { activityId, dueOn, title: done.title, submission: done.number } });
    return this.companyDetail(actor.id, k);
  }
}
