import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { CompanyProgramView, MonitoringPage, MonitoringRow, RoadmapOp, StaffRoadmapView } from '@radar/contracts';
import type { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { RoadmapService, type RoadmapOwner } from '../acceleration/roadmap.service.js';
import { IssueService } from '../acceleration/issue.service.js';
import { ReportService } from '../acceleration/report.service.js';
import { TaskService } from '../acceleration/task.service.js';
import { AccessService } from '../access/access.service.js';
import { AuditService } from '../audit/audit.service.js';
import { LearningService } from '../learning/learning.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { reportOwners, reviewQueue } from './report-helpers.js';

type Actor = { id: string; ip: string | null };
/** Accepted companies: active participants and graduates (read-only). */
const ACCEPTED: Prisma.EnrollmentWhereInput = { level: 'accepted', subStatus: { in: ['active', 'graduated'] } };

/**
 * Roadmaps from the workspaces (6.1, P-42): Coach › Monitoring & Progress (Coach spec §3.4 A–B) and
 * Company › Program & Learning (Company spec §13.3 A). This module owns enrollments, so it resolves who may
 * see which roadmap; the acceleration module owns the roadmaps themselves.
 */
@Injectable()
export class CompanyRoadmapsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly roadmaps: RoadmapService,
    private readonly programs: ProgramsService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly tasks: TaskService,
    private readonly reports: ReportService,
    private readonly learning: LearningService,
    private readonly issues: IssueService,
  ) {}

  private async coachPrograms(userId: string) {
    const programs = await this.programs.staffPrograms(userId, 'coach');
    return { programs, titles: new Map(programs.map((p) => [p.id, p.title])) };
  }

  async monitoring(userId: string, q: { q: string; program: string }): Promise<MonitoringPage> {
    const { programs, titles } = await this.coachPrograms(userId);
    const ids = programs.map((p) => p.id).filter((id) => !q.program || id === q.program);
    const list = await this.prisma.client.enrollment.findMany({
      where: { programId: { in: ids }, ...ACCEPTED, ...(q.q ? { company: { name: { contains: q.q, mode: 'insensitive' } } } : {}) },
      include: { company: { select: { id: true, name: true } } },
      orderBy: [{ subStatus: 'asc' }, { updatedAt: 'desc' }],
      take: 200,
    });
    // Opening the list creates missing roadmaps from the template, like opening each company would.
    for (const e of list) {
      if (e.subStatus === 'active') await this.roadmaps.ensure(this.owner(e, titles.get(e.programId) ?? ''), true);
    }
    const [summaries, tasks, reports, reviews, learning, issues] = await Promise.all([
      this.roadmaps.summaries(list.map((e) => e.id)),
      this.tasks.summaries(list.map((e) => e.id)),
      reportOwners(this.prisma, list).then((o) => this.reports.summaries(o)),
      reviewQueue(this.prisma, this.tasks, this.reports, ids, 6),
      this.learning.progressOf(list.map((e) => ({ enrollmentId: e.id, programId: e.programId }))),
      this.issues.counts(list.map((e) => e.id)),
    ]);
    const rows: MonitoringRow[] = list.map((e) => {
      const s = summaries.get(e.id);
      const t = tasks.get(e.id)?.counts;
      const r = reports.get(e.id)?.counts;
      return {
        companyId: e.companyId,
        companyName: e.company.name,
        programId: e.programId,
        programTitle: titles.get(e.programId) ?? '—',
        graduated: e.subStatus === 'graduated',
        currentPhase: s?.currentPhase ?? null,
        progress: s?.progress ?? null,
        updatedAt: s?.updatedAt ?? null,
        awaitingReview: (t?.submitted ?? 0) + (r?.submitted ?? 0),
        overdueTasks: t?.overdue ?? 0,
        overdueReports: r?.overdue ?? 0,
        learning: learning.get(e.id) ?? { done: 0, lessons: 0 },
        openIssues: issues.get(e.id)?.open ?? 0,
      };
    });
    const names = new Set(list.map((e) => e.companyId));
    return { rows, programs, awaitingReview: reviews.items.filter((r) => names.has(r.companyId)) };
  }

  private owner(e: { id: string; companyId: string; programId: string }, programTitle: string): RoadmapOwner {
    return { enrollmentId: e.id, companyId: e.companyId, programId: e.programId, programTitle };
  }

  /** The accepted enrollment of a company in one of the coach's programs; otherwise the company does not exist for them. */
  async coachEnrollment(userId: string, companyId: string) {
    const { titles } = await this.coachPrograms(userId);
    const e = await this.prisma.client.enrollment.findFirst({
      where: { companyId, programId: { in: [...titles.keys()] }, ...ACCEPTED },
      include: { company: { select: { name: true } } },
      orderBy: [{ subStatus: 'asc' }, { updatedAt: 'desc' }],
    });
    if (!e) throw new NotFoundException('این شرکت در برنامه‌های شما شرکت‌کننده نیست.');
    return { e, title: titles.get(e.programId) ?? '—' };
  }

  async staffView(userId: string, companyId: string): Promise<StaffRoadmapView> {
    const { e, title } = await this.coachEnrollment(userId, companyId);
    const graduated = e.subStatus === 'graduated';
    const roadmap = await this.roadmaps.ensure(this.owner(e, title), !graduated);
    const [template, changes] = await Promise.all([this.roadmaps.template(e.programId), roadmap ? this.roadmaps.changes(roadmap.id) : []]);
    return { companyId, companyName: e.company.name, programId: e.programId, programTitle: title, roadmap, templatePhases: template.phases.length, changes, editable: !graduated, graduated };
  }

  async edit(actor: Actor, companyId: string, version: string, op: RoadmapOp): Promise<StaffRoadmapView> {
    const { e, title } = await this.coachEnrollment(actor.id, companyId);
    if (e.subStatus === 'graduated') throw new BadRequestException('نقشه‌ی راه شرکت فارغ‌التحصیل فقط‌خواندنی است.');
    const done = await this.roadmaps.apply(actor.id, this.owner(e, title), version, op);
    await this.audit.record({ actorId: actor.id, action: 'roadmap.changed', entityType: 'company', entityId: companyId, ip: actor.ip, data: { programId: e.programId, change: done.kind, summary: done.summary, op } });
    return this.staffView(actor.id, companyId);
  }

  /** What the company sees in «برنامه و آموزش» › roadmap. */
  async companyView(userId: string): Promise<CompanyProgramView> {
    const { ctx, enrollment } = await this.access.context(userId, 'company');
    const position = ctx.lifecycle ?? 'registered';
    if (enrollment && (position === 'participant' || position === 'graduated')) {
      const [brief, member] = await Promise.all([this.programs.brief(enrollment.programId), this.prisma.client.enrollment.findUnique({ where: { id: enrollment.enrollmentId }, select: { companyId: true } })]);
      const owner = { enrollmentId: enrollment.enrollmentId, companyId: member!.companyId, programId: enrollment.programId, programTitle: enrollment.programTitle };
      const roadmap = await this.roadmaps.ensure(owner, position === 'participant');
      return { state: position === 'participant' ? 'active' : 'archived', program: brief ? { id: brief.id, title: brief.title, startsOn: brief.startsOn, endsOn: brief.endsOn } : null, preview: null, roadmap };
    }
    // Registered or applicant: the program's general path only (Company spec §13.3, Level 1–2).
    const programId = enrollment?.programId ?? (await this.programs.publicPrograms('current'))[0]?.id ?? null;
    const brief = programId ? await this.programs.brief(programId) : null;
    return {
      state: 'preview',
      program: brief ? { id: brief.id, title: brief.title, startsOn: brief.startsOn, endsOn: brief.endsOn } : null,
      preview: brief ? await this.roadmaps.preview(brief.id, brief.title) : null,
      roadmap: null,
    };
  }
}
