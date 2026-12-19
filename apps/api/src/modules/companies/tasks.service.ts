import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  CONDITION_STATUS_LABELS,
  emptyTaskCounts,
  INFO_REQUEST_STATUS_LABELS,
  type AdmissionWorkItem,
  type CompanyTaskDetail,
  type CompanyTasksView,
  type FileMeta,
  type PersonRef,
  type StaffTaskDetail,
  type StaffTasksView,
  type TaskAwaitingReview,
} from '@radar/contracts';
import type { z } from 'zod';
import type { taskCreateSchema, taskReviewSchema, taskSubmitSchema, taskUpdateSchema } from '@radar/contracts';
import { DomainEvents } from '../../core/events.js';
import { PrismaService } from '../../core/prisma.service.js';
import { TASK_RESOURCE_PURPOSE, TASK_SUBMISSION_PURPOSE, TaskService, type TaskOwner } from '../acceleration/task.service.js';
import { AccessService } from '../access/access.service.js';
import { AuditService } from '../audit/audit.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { CompanyApplicationService } from './company-application.service.js';
import { CompanyRoadmapsService } from './roadmaps.service.js';

type Actor = { id: string; ip: string | null };
const APPLICATION_HREF = '/workspace/company/application';

/**
 * Tasks from the workspaces (6.1b, P-43): Coach › Monitoring › tasks (Coach spec §3.4 C) and Company › «وظایف و
 * گزارش‌دهی» (Company spec §13.4). This module owns enrollments and members, so it decides who may act on which
 * company; the acceleration module owns the tasks.
 */
@Injectable()
export class CompanyTasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tasks: TaskService,
    private readonly roadmaps: CompanyRoadmapsService,
    private readonly access: AccessService,
    private readonly users: UserDirectoryService,
    private readonly application: CompanyApplicationService,
    private readonly audit: AuditService,
    private readonly events: DomainEvents,
  ) {}

  private async members(companyId: string): Promise<PersonRef[]> {
    const rows = await this.prisma.client.companyMember.findMany({ where: { companyId, inviteStatus: 'active' }, orderBy: { createdAt: 'asc' }, select: { userId: true } });
    const names = await this.users.basics(rows.map((r) => r.userId));
    return rows.flatMap((r) => {
      const u = names.get(r.userId);
      return u ? [{ id: u.id, fullName: u.fullName }] : [];
    });
  }

  // ─── Coach ─────────────────────────────────────────────────────────────────

  private async coach(userId: string, companyId: string) {
    const { e, title } = await this.roadmaps.coachEnrollment(userId, companyId);
    const owner: TaskOwner = { enrollmentId: e.id, companyId, programId: e.programId };
    return { e, title, owner, graduated: e.subStatus === 'graduated' };
  }

  private async writable(userId: string, companyId: string) {
    const c = await this.coach(userId, companyId);
    if (c.graduated) throw new BadRequestException('وظایف شرکت فارغ‌التحصیل فقط‌خواندنی است.');
    return c;
  }

  private async checkAssignee(companyId: string, assigneeId: string | null) {
    if (!assigneeId) return;
    const ok = await this.prisma.client.companyMember.count({ where: { companyId, userId: assigneeId, inviteStatus: 'active' } });
    if (!ok) throw new BadRequestException({ message: 'مسئول انتخاب‌شده عضو این شرکت نیست.', fields: { assigneeId: 'عضو این شرکت نیست.' } });
  }

  async staffList(userId: string, companyId: string): Promise<StaffTasksView> {
    const { e, title, owner, graduated } = await this.coach(userId, companyId);
    const [list, program, members] = await Promise.all([this.tasks.list(owner), this.tasks.programTasks(e.programId), this.members(companyId)]);
    return { companyId, companyName: e.company.name, programId: e.programId, programTitle: title, graduated, editable: !graduated, tasks: list.tasks, counts: list.counts, programTasks: program.tasks, members };
  }

  async staffDetail(userId: string, companyId: string, taskId: string): Promise<StaffTaskDetail> {
    const { e, title, owner, graduated } = await this.coach(userId, companyId);
    const [view, changes, members] = await Promise.all([this.tasks.view(owner, taskId), this.tasks.changes(owner, taskId), this.members(companyId)]);
    return { ...view, companyId, companyName: e.company.name, programTitle: title, editable: !graduated, members, changes };
  }

  async uploadResource(actor: Actor, companyId: string, input: { name: string; body: Buffer }): Promise<FileMeta> {
    const { owner } = await this.writable(actor.id, companyId);
    return this.tasks.storeFile(owner, TASK_RESOURCE_PURPOSE, { ...input, actorId: actor.id });
  }

  async create(actor: Actor, companyId: string, input: z.output<typeof taskCreateSchema>): Promise<StaffTaskDetail> {
    const { owner } = await this.writable(actor.id, companyId);
    await this.checkAssignee(companyId, input.assigneeId);
    const id = await this.tasks.create(actor.id, owner, input);
    await this.audit.record({ actorId: actor.id, action: 'task.assigned', entityType: 'company', entityId: companyId, ip: actor.ip, data: { taskId: id, programId: owner.programId, title: input.title, source: input.programTaskId ? 'program' : 'coach', dueOn: input.dueOn } });
    await this.events.publish({ type: 'task.assigned', actorId: actor.id, audience: { companyIds: [companyId] }, ref: { kind: 'task', id, companyId }, subject: input.title });
    return this.staffDetail(actor.id, companyId, id);
  }

  async update(actor: Actor, companyId: string, taskId: string, input: z.output<typeof taskUpdateSchema>): Promise<StaffTaskDetail> {
    const { owner } = await this.writable(actor.id, companyId);
    await this.checkAssignee(companyId, input.assigneeId);
    const title = await this.tasks.update(actor.id, owner, taskId, input);
    await this.audit.record({ actorId: actor.id, action: 'task.updated', entityType: 'company', entityId: companyId, ip: actor.ip, data: { taskId, title, reason: input.reason || null } });
    return this.staffDetail(actor.id, companyId, taskId);
  }

  async review(actor: Actor, companyId: string, taskId: string, input: z.output<typeof taskReviewSchema>): Promise<StaffTaskDetail> {
    const { owner } = await this.writable(actor.id, companyId);
    const done = await this.tasks.review(actor.id, owner, taskId, input);
    await this.audit.record({ actorId: actor.id, action: 'task.reviewed', entityType: 'company', entityId: companyId, ip: actor.ip, data: { taskId, title: done.title, submission: done.number, verdict: input.verdict } });
    await this.events.publish({ type: 'task.reviewed', actorId: actor.id, audience: { companyIds: [companyId] }, ref: { kind: 'task', id: taskId, companyId }, subject: done.title });
    return this.staffDetail(actor.id, companyId, taskId);
  }

  async close(actor: Actor, companyId: string, taskId: string, to: 'done' | 'cancelled', reason: string): Promise<StaffTaskDetail> {
    const { owner } = await this.writable(actor.id, companyId);
    const title = await this.tasks.close(actor.id, owner, taskId, to, reason);
    await this.audit.record({ actorId: actor.id, action: to === 'done' ? 'task.completed' : 'task.cancelled', entityType: 'company', entityId: companyId, ip: actor.ip, data: { taskId, title, reason } });
    return this.staffDetail(actor.id, companyId, taskId);
  }

  async staffFile(userId: string, companyId: string, taskId: string, fileId: string) {
    const { owner } = await this.coach(userId, companyId);
    return this.tasks.openFile(owner, taskId, fileId);
  }

  /** Submissions waiting for this coach's review, with company names (dashboard and monitoring). */
  async awaitingReview(programIds: string[], take = 8): Promise<{ items: TaskAwaitingReview[]; total: number }> {
    const { items, total } = await this.tasks.awaitingReview(programIds, take);
    const companies = await this.prisma.client.company.findMany({ where: { id: { in: items.map((i) => i.companyId) } }, select: { id: true, name: true } });
    const names = new Map(companies.map((c) => [c.id, c.name]));
    return { total, items: items.map((i) => ({ ...i, companyName: names.get(i.companyId) ?? '—' })) };
  }

  // ─── Company ───────────────────────────────────────────────────────────────

  /** The member's company and current enrollment, with its lifecycle position. */
  private async companyOwner(userId: string) {
    const m = await this.prisma.client.companyMember.findFirst({ where: { userId, inviteStatus: 'active' }, orderBy: { createdAt: 'asc' } });
    if (!m) throw new ForbiddenException('شما عضو هیچ شرکتی نیستید.');
    const { ctx, enrollment } = await this.access.context(userId, 'company');
    const position = ctx.lifecycle ?? 'registered';
    const owner: TaskOwner | null = enrollment && (position === 'participant' || position === 'graduated') ? { enrollmentId: enrollment.enrollmentId, companyId: m.companyId, programId: enrollment.programId } : null;
    return { companyId: m.companyId, position, owner, programTitle: enrollment?.programTitle ?? null };
  }

  /** Applicant: admission requests and conditions still in the admission workflow (they are not tasks, P-43). */
  private async admissionWork(userId: string): Promise<AdmissionWorkItem[]> {
    const page = await this.application.page(userId);
    const app = page.current?.status === 'submitted' ? page.current : null;
    if (!app) return [];
    const items: AdmissionWorkItem[] = app.requests.map((r) => ({ kind: 'request', id: r.id, title: r.body, status: INFO_REQUEST_STATUS_LABELS[r.status], open: r.status === 'open', at: r.createdAt, href: `${APPLICATION_HREF}#requests` }));
    for (const c of app.decision?.conditions ?? []) {
      items.push({ kind: 'condition', id: c.id, title: c.title, status: CONDITION_STATUS_LABELS[c.status], open: c.status === 'pending' || c.status === 'needs_changes', at: c.submittedAt, href: `${APPLICATION_HREF}#decision` });
    }
    return items.sort((a, b) => Number(b.open) - Number(a.open));
  }

  async companyList(userId: string): Promise<CompanyTasksView> {
    const { position, owner, programTitle } = await this.companyOwner(userId);
    if (!owner) {
      if (position !== 'applicant') throw new ForbiddenException('وظایف و گزارش‌ها بعد از ارسال درخواست پذیرش فعال می‌شوند.');
      return { state: 'admission', programTitle, tasks: [], counts: emptyTaskCounts(), admission: await this.admissionWork(userId), youId: userId };
    }
    const list = await this.tasks.list(owner);
    return { state: position === 'participant' ? 'active' : 'archived', programTitle, tasks: list.tasks, counts: list.counts, admission: [], youId: userId };
  }

  private async participantOwner(userId: string) {
    const o = await this.companyOwner(userId);
    if (!o.owner) throw new NotFoundException('این وظیفه پیدا نشد.');
    return { ...o, owner: o.owner };
  }

  async companyDetail(userId: string, taskId: string): Promise<CompanyTaskDetail> {
    const { owner, position, programTitle } = await this.participantOwner(userId);
    const view = await this.tasks.view(owner, taskId);
    return { ...view, canSubmit: position === 'participant' && (view.status === 'open' || view.status === 'revision'), programTitle: programTitle ?? '—' };
  }

  private async submittable(userId: string) {
    const o = await this.participantOwner(userId);
    if (o.position !== 'participant') throw new ForbiddenException('وظایف شرکت فارغ‌التحصیل فقط‌خواندنی است.');
    return o.owner;
  }

  async uploadSubmissionFile(actor: Actor, taskId: string, input: { name: string; body: Buffer }): Promise<FileMeta> {
    const owner = await this.submittable(actor.id);
    const view = await this.tasks.view(owner, taskId);
    if (view.status !== 'open' && view.status !== 'revision') throw new BadRequestException({ message: 'این وظیفه منتظر ارسال کار نیست.', code: 'not_open' });
    return this.tasks.storeFile(owner, TASK_SUBMISSION_PURPOSE, { ...input, actorId: actor.id });
  }

  async submit(actor: Actor, taskId: string, input: z.output<typeof taskSubmitSchema>): Promise<CompanyTaskDetail> {
    const owner = await this.submittable(actor.id);
    const done = await this.tasks.submit(actor.id, owner, taskId, input);
    await this.audit.record({ actorId: actor.id, action: 'task.submitted', entityType: 'company', entityId: owner.companyId, ip: actor.ip, data: { taskId, title: done.title, submission: done.number, files: input.fileIds.length } });
    return this.companyDetail(actor.id, taskId);
  }
}
