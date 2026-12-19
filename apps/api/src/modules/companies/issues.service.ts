import { BadRequestException, Injectable } from '@nestjs/common';
import { ADMIN_ISSUES_PAGE_SIZE, type AdminIssueQuery, type AdminIssuesView, type CoachIssuesView, CorrectiveActionInput, IssueKind, IssueSeverity, MeetingActionStatus, PerformanceIndicators } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { IssueService, type Assignable, type IssueOwner } from '../acceleration/issue.service.js';
import { ReportService } from '../acceleration/report.service.js';
import { RoadmapService } from '../acceleration/roadmap.service.js';
import { TaskService } from '../acceleration/task.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { LearningService } from '../learning/learning.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { reportOwners } from './report-helpers.js';
import { CompanyRoadmapsService } from './roadmaps.service.js';

type Actor = { id: string; ip: string | null };

/**
 * Coach › Monitoring & Progress › performance and issues (6.5c, P-55; Coach §3.4 E–F). This module owns enrollments
 * and company members, so it resolves the coach's company, who may be named responsible, and the indicators from
 * the program's own data; the acceleration module owns issues and corrective actions.
 */
@Injectable()
export class CompanyIssuesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly roadmaps: CompanyRoadmapsService,
    private readonly roadmapData: RoadmapService,
    private readonly tasks: TaskService,
    private readonly reports: ReportService,
    private readonly learning: LearningService,
    private readonly issues: IssueService,
    private readonly programs: ProgramsService,
    private readonly users: UserDirectoryService,
  ) {}

  private async scope(userId: string, companyId: string) {
    const { e, title } = await this.roadmaps.coachEnrollment(userId, companyId);
    const owner: IssueOwner = { enrollmentId: e.id, companyId, programId: e.programId };
    return { e, title, owner, graduated: e.subStatus === 'graduated' };
  }

  private async assignable(companyId: string, programId: string): Promise<Assignable> {
    const [members, staff] = await Promise.all([
      this.prisma.client.companyMember.findMany({ where: { companyId }, select: { userId: true } }),
      this.programs.staffOf([programId]),
    ]);
    return { company: new Set(members.map((m) => m.userId)), team: new Set(staff.filter((s) => s.role === 'coach').map((s) => s.userId)) };
  }

  private async writable(userId: string, companyId: string) {
    const s = await this.scope(userId, companyId);
    if (s.graduated) throw new BadRequestException('شرکت فارغ‌التحصیل شده است؛ مشکلات و اقدام‌ها فقط‌خواندنی است.');
    return s;
  }

  async view(userId: string, companyId: string): Promise<CoachIssuesView> {
    const { e, title, owner, graduated } = await this.scope(userId, companyId);
    const ref = [{ id: e.id, companyId, programId: e.programId, createdAt: e.createdAt }];
    const [rows, who, summary, tasks, reports, learning, counts] = await Promise.all([
      this.issues.list(e.id),
      this.assignable(companyId, e.programId),
      this.roadmapData.summaries([e.id]),
      this.tasks.summaries([e.id]),
      reportOwners(this.prisma, ref).then((o) => this.reports.summaries(o)),
      this.learning.progressOf([{ enrollmentId: e.id, programId: e.programId }]),
      this.issues.counts([e.id]),
    ]);
    const people = await this.users.basics([...who.company, ...who.team]);
    const list = (ids: Set<string>) => [...ids].map((id) => people.get(id)).filter((p) => !!p).map((p) => ({ id: p!.id, fullName: p!.fullName })).sort((a, b) => a.fullName.localeCompare(b.fullName, 'fa'));
    const progress = summary.get(e.id)?.progress ?? null;
    const t = tasks.get(e.id)?.counts ?? null;
    const r = reports.get(e.id)?.counts ?? null;
    const c = counts.get(e.id) ?? { open: 0, high: 0, overdueActions: 0 };
    const counted = t ? t.open + t.submitted + t.revision + t.done : 0;
    const indicators: PerformanceIndicators = {
      roadmap: progress,
      tasks: t,
      taskCompletion: t && counted ? Math.round((t.done / counted) * 100) : null,
      reports: r,
      learning: learning.get(e.id) ?? { done: 0, lessons: 0 },
      delayed: (progress?.milestones.overdue ?? 0) + (t?.overdue ?? 0) + (r?.overdue ?? 0) + c.overdueActions,
      openIssues: c.open,
      highIssues: c.high,
    };
    return {
      companyId,
      companyName: e.company.name,
      programTitle: title,
      graduated,
      editable: !graduated,
      indicators,
      issues: await this.issues.views(rows),
      people: { company: list(who.company), team: list(who.team) },
    };
  }

  async create(actor: Actor, companyId: string, input: { kind: IssueKind; severity: IssueSeverity; title: string; description: string; actions: CorrectiveActionInput[] }): Promise<{ id: string }> {
    const { owner } = await this.writable(actor.id, companyId);
    return { id: await this.issues.create(actor, owner, await this.assignable(companyId, owner.programId), input) };
  }

  async update(actor: Actor, companyId: string, id: string, input: { kind: IssueKind; severity: IssueSeverity; title: string; description: string; expectedUpdatedAt: string }): Promise<void> {
    const { owner } = await this.writable(actor.id, companyId);
    await this.issues.update(actor, owner, id, input);
  }

  async resolve(actor: Actor, companyId: string, id: string, resolution: string, expectedUpdatedAt: string): Promise<void> {
    const { owner } = await this.writable(actor.id, companyId);
    await this.issues.resolve(actor, owner, id, resolution, expectedUpdatedAt);
  }

  async reopen(actor: Actor, companyId: string, id: string, expectedUpdatedAt: string): Promise<void> {
    const { owner } = await this.writable(actor.id, companyId);
    await this.issues.reopen(actor, owner, id, expectedUpdatedAt);
  }

  async addAction(actor: Actor, companyId: string, id: string, input: CorrectiveActionInput): Promise<void> {
    const { owner } = await this.writable(actor.id, companyId);
    await this.issues.addAction(actor, owner, id, await this.assignable(companyId, owner.programId), input);
  }

  async setActionStatus(actor: Actor, companyId: string, id: string, actionId: string, status: MeetingActionStatus): Promise<void> {
    const { owner } = await this.writable(actor.id, companyId);
    await this.issues.setActionStatus(actor, owner, id, actionId, status);
  }

  /** Admin › Companies & CRM › Issues: read-only across every company (7.3d2, P-66); coaches keep managing them. */
  async adminList(q: AdminIssueQuery): Promise<AdminIssuesView> {
    const companyIds = q.q
      ? (await this.prisma.client.company.findMany({ where: { name: { contains: q.q, mode: 'insensitive' } }, select: { id: true }, take: 200 })).map((c) => c.id)
      : undefined;
    const take = ADMIN_ISSUES_PAGE_SIZE;
    const [{ rows, total }, counts, programs] = await Promise.all([
      this.issues.search({ status: q.status, severity: q.severity, kind: q.kind, programId: q.program, overdue: q.overdue === '1', q: q.q, companyIds, skip: (q.page - 1) * take, take }),
      this.issues.totals(),
      this.programs.options(),
    ]);
    const [views, names] = await Promise.all([this.issues.views(rows), this.prisma.client.company.findMany({ where: { id: { in: rows.map((r) => r.companyId) } }, select: { id: true, name: true } })]);
    const companyName = new Map(names.map((c) => [c.id, c.name]));
    const title = new Map(programs.map((p) => [p.id, p.title]));
    return {
      rows: views.map((v, i) => ({ ...v, company: { id: rows[i]!.companyId, name: companyName.get(rows[i]!.companyId) ?? '—' }, program: { id: rows[i]!.programId, title: title.get(rows[i]!.programId) ?? '—' } })),
      total,
      page: q.page,
      pageSize: take,
      counts,
      programs,
    };
  }
}
