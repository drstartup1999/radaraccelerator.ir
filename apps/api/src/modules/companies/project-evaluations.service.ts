import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  REPORT_STATUS_LABELS,
  type CoachProjectEvaluationsView,
  type ProgramProjectEvaluationsView,
  type ProjectEvaluationDetail,
  type ProjectEvaluationFilter,
  type ProjectEvaluationRequestInput,
  type ProjectEvaluationsPage,
  type ProjectReviewView,
} from '@radar/contracts';
import type { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { ProjectEvaluationService, type ProjectEvaluationDb } from '../acceleration/project-evaluation.service.js';
import { ReportService } from '../acceleration/report.service.js';
import { RoadmapService } from '../acceleration/roadmap.service.js';
import { AccessService } from '../access/access.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { reportOwners } from './report-helpers.js';
import { CompanyRoadmapsService } from './roadmaps.service.js';

type Actor = { id: string; ip: string | null };
type Viewer = { kind: 'council' | 'coach' | 'admin'; userId: string; manage?: boolean };

const fa = (n: number) => n.toLocaleString('fa-IR');

/**
 * Project and performance evaluation from the workspaces (6.5b, P-54; Council §3.3). This module owns companies
 * and enrollments, so it decides who sees which request: coaches of the program for its participants, council
 * members of the program (or who already reviewed), and admins with programs.view; the acceleration module owns
 * the requests, reviews and results.
 */
@Injectable()
export class ProjectEvaluationsWorkspaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly evaluations: ProjectEvaluationService,
    private readonly roadmaps: CompanyRoadmapsService,
    private readonly roadmapData: RoadmapService,
    private readonly reports: ReportService,
    private readonly programs: ProgramsService,
    private readonly access: AccessService,
  ) {}

  private async names(ids: string[]): Promise<Map<string, string>> {
    if (!ids.length) return new Map();
    const rows = await this.prisma.client.company.findMany({ where: { id: { in: [...new Set(ids)] } }, select: { id: true, name: true } });
    return new Map(rows.map((c) => [c.id, c.name]));
  }

  private async rowsOf(list: ProjectEvaluationDb[], viewerId?: string) {
    return this.evaluations.rows(list, await this.names(list.map((e) => e.companyId)), viewerId);
  }

  // ── coach ─────────────────────────────────────────────────────────────────

  async coachView(userId: string, companyId: string): Promise<CoachProjectEvaluationsView> {
    const { e, title } = await this.roadmaps.coachEnrollment(userId, companyId);
    const owner = { enrollmentId: e.id, companyId, programId: e.programId };
    const [form, members, milestones, list] = await Promise.all([
      this.evaluations.formOf(e.programId),
      this.evaluations.memberIds(e.programId),
      e.subStatus === 'graduated' ? [] : this.evaluations.openMilestones(owner),
      this.evaluations.list({ enrollmentId: e.id }),
    ]);
    return {
      companyId,
      companyName: e.company.name,
      programId: e.programId,
      programTitle: title,
      graduated: e.subStatus === 'graduated',
      formReady: !!form.versionId,
      councilReady: members.length > 0,
      milestones,
      evaluations: await this.rowsOf(list),
    };
  }

  async coachRequest(actor: Actor, companyId: string, input: Required<ProjectEvaluationRequestInput>): Promise<{ id: string }> {
    const { e } = await this.roadmaps.coachEnrollment(actor.id, companyId);
    if (e.subStatus === 'graduated') throw new BadRequestException('شرکت فارغ‌التحصیل شده است؛ درخواست ارزیابی تازه ممکن نیست.');
    const created = await this.evaluations.request(actor, { enrollmentId: e.id, companyId, programId: e.programId }, input);
    return { id: created.id };
  }

  private async coachEvaluation(userId: string, companyId: string, id: string): Promise<ProjectEvaluationDb> {
    const { e } = await this.roadmaps.coachEnrollment(userId, companyId);
    const ev = await this.evaluations.find(id);
    if (ev.enrollmentId !== e.id) throw new NotFoundException('این ارزیابی پیدا نشد.');
    return ev;
  }

  async coachDetail(userId: string, companyId: string, id: string): Promise<ProjectEvaluationDetail> {
    return this.detail(await this.coachEvaluation(userId, companyId, id), { kind: 'coach', userId });
  }

  async coachCancel(actor: Actor, companyId: string, id: string, reason: string, expectedUpdatedAt: string): Promise<void> {
    await this.evaluations.cancel(actor, await this.coachEvaluation(actor.id, companyId, id), reason, expectedUpdatedAt);
  }

  // ── council ───────────────────────────────────────────────────────────────

  private async councilScope(userId: string): Promise<{ programs: { id: string; title: string }[]; where: Prisma.ProjectEvaluationWhereInput }> {
    const programs = await this.programs.staffPrograms(userId, 'council');
    const reviewed = await this.evaluations.reviewerEvaluationIds(userId);
    return { programs, where: { OR: [{ programId: { in: programs.map((p) => p.id) } }, { id: { in: reviewed } }] } };
  }

  async councilPage(userId: string, q: { filter: ProjectEvaluationFilter; program: string; q: string }): Promise<ProjectEvaluationsPage> {
    const { programs, where } = await this.councilScope(userId);
    const companyIds = q.q ? (await this.prisma.client.company.findMany({ where: { name: { contains: q.q, mode: 'insensitive' } }, select: { id: true }, take: 300 })).map((c) => c.id) : null;
    const list = await this.evaluations.list({ AND: [where, q.program ? { programId: q.program } : {}, companyIds ? { companyId: { in: companyIds } } : {}] });
    const memberOf = new Set(programs.map((p) => p.id));
    const bucket = (e: ProjectEvaluationDb): ProjectEvaluationFilter => {
      if (e.status !== 'open') return 'done';
      const you = ProjectEvaluationService.memberState(e, userId);
      return you !== 'submitted' && memberOf.has(e.programId) ? 'todo' : 'waiting';
    };
    const counts = { todo: 0, waiting: 0, done: 0 };
    for (const e of list) counts[bucket(e)]++;
    const shown = list.filter((e) => bucket(e) === q.filter);
    if (q.filter !== 'done') shown.reverse(); // oldest request first while it waits
    return { rows: await this.rowsOf(shown, userId), programs, counts };
  }

  private async councilEvaluation(userId: string, id: string): Promise<ProjectEvaluationDb> {
    const { where } = await this.councilScope(userId);
    const [e] = await this.evaluations.list({ AND: [where, { id }] }, 1);
    if (!e) throw new NotFoundException('این ارزیابی پیدا نشد.');
    return e;
  }

  async councilDetail(userId: string, id: string): Promise<ProjectEvaluationDetail> {
    return this.detail(await this.councilEvaluation(userId, id), { kind: 'council', userId });
  }

  async councilStart(actor: Actor, id: string): Promise<{ id: string }> {
    return { id: await this.evaluations.start(actor, await this.councilEvaluation(actor.id, id)) };
  }

  async councilReview(userId: string, reviewId: string): Promise<ProjectReviewView> {
    const { evaluation } = await this.evaluations.review(reviewId);
    const names = await this.names([evaluation.companyId]);
    return this.evaluations.reviewView(userId, reviewId, names.get(evaluation.companyId) ?? '—');
  }

  // ── admin ─────────────────────────────────────────────────────────────────

  async adminProgram(userId: string, programId: string): Promise<ProgramProjectEvaluationsView> {
    await this.access.require(userId, 'programs.view');
    const program = await this.programs.adminSummary(programId);
    if (!program) throw new NotFoundException('این برنامه پیدا نشد.');
    const [form, choices, manage, list] = await Promise.all([this.evaluations.formOf(programId), this.evaluations.choices(), this.access.can(userId, 'programs.manage'), this.evaluations.list({ programId })]);
    return {
      programId,
      programTitle: program.title,
      editable: manage && program.status !== 'archived',
      form: form.ref,
      choices,
      councilMembers: program.staff.filter((s) => s.role === 'council').length,
      evaluations: await this.rowsOf(list),
    };
  }

  async adminSetForm(actor: Actor, programId: string, formVersionId: string | null): Promise<ProgramProjectEvaluationsView> {
    await this.access.require(actor.id, 'programs.manage');
    const program = await this.programs.adminSummary(programId);
    if (!program) throw new NotFoundException('این برنامه پیدا نشد.');
    if (program.status === 'archived') throw new BadRequestException('برنامه‌ی بایگانی‌شده فقط‌خواندنی است. برای ویرایش، اول آن را از بایگانی خارج کنید.');
    await this.evaluations.setForm(actor, programId, formVersionId);
    return this.adminProgram(actor.id, programId);
  }

  private async adminEvaluation(userId: string, programId: string, id: string): Promise<ProjectEvaluationDb> {
    await this.access.require(userId, 'programs.view');
    const e = await this.evaluations.find(id);
    if (e.programId !== programId) throw new NotFoundException('این ارزیابی پیدا نشد.');
    return e;
  }

  async adminDetail(userId: string, programId: string, id: string): Promise<ProjectEvaluationDetail> {
    const e = await this.adminEvaluation(userId, programId, id);
    return this.detail(e, { kind: 'admin', userId, manage: await this.access.can(userId, 'programs.manage') });
  }

  async adminCancel(actor: Actor, programId: string, id: string, reason: string, expectedUpdatedAt: string): Promise<void> {
    await this.access.require(actor.id, 'programs.manage');
    await this.evaluations.cancel(actor, await this.adminEvaluation(actor.id, programId, id), reason, expectedUpdatedAt);
  }

  async adminClose(actor: Actor, programId: string, id: string, note: string, expectedUpdatedAt: string): Promise<void> {
    await this.access.require(actor.id, 'programs.manage');
    await this.evaluations.close(actor, await this.adminEvaluation(actor.id, programId, id), note, expectedUpdatedAt);
  }

  // ── shared file ───────────────────────────────────────────────────────────

  private async detail(e: ProjectEvaluationDb, viewer: Viewer): Promise<ProjectEvaluationDetail> {
    const enrollment = await this.prisma.client.enrollment.findUnique({ where: { id: e.enrollmentId }, include: { company: { select: { id: true, name: true, sector: true, profile: true } } } });
    if (!enrollment) throw new NotFoundException('این ارزیابی پیدا نشد.');
    const owner = { enrollmentId: e.enrollmentId, companyId: e.companyId, programId: e.programId, programTitle: '' };
    const [[row], form, result, memberProgress, individual, roadmap, reportOwner, history, members] = await Promise.all([
      this.rowsOf([e], viewer.kind === 'council' ? viewer.userId : undefined),
      this.evaluations.form(e),
      this.evaluations.result(e),
      this.evaluations.progress(e, viewer.userId),
      this.evaluations.individual(e),
      this.roadmapData.ensure(owner, false),
      reportOwners(this.prisma, [enrollment]),
      this.evaluations.list({ enrollmentId: e.enrollmentId, status: 'completed', id: { not: e.id } }, 20),
      this.evaluations.memberIds(e.programId),
    ]);
    const reports = reportOwner[0] ? (await this.reports.list(reportOwner[0])).reports.filter((r) => r.lastSubmittedAt) : [];
    const profile = (enrollment.company.profile ?? {}) as { products?: string | null };
    const mine = e.reviews.find((r) => r.memberId === viewer.userId);
    const open = e.status === 'open';
    const anySubmitted = e.reviews.some((r) => r.status === 'submitted');
    return {
      ...row!,
      company: { id: enrollment.company.id, name: enrollment.company.name, sector: enrollment.company.sector, description: profile.products ?? null },
      summary: e.summary,
      note: e.note,
      cancelReason: e.cancelReason,
      form,
      roadmap: (roadmap?.phases ?? []).map((p) => ({ title: p.title, state: p.state, deliverables: p.deliverables, milestones: p.milestones.map((m) => ({ id: m.id, title: m.title, dueOn: m.dueOn, achievedAt: m.achievedAt })) })),
      reports: reports.slice(-12).reverse().map((r) => ({ title: r.activityTitle, period: `دوره‌ی ${fa(r.period)} از ${fa(r.periods)}`, status: REPORT_STATUS_LABELS[r.status], submittedAt: r.lastSubmittedAt })),
      memberProgress,
      myReview: viewer.kind === 'council' && mine ? { id: mine.id, state: ProjectEvaluationService.memberState(e, viewer.userId) } : null,
      canReview: viewer.kind === 'council' && open && members.includes(viewer.userId),
      result,
      individual,
      history: await this.rowsOf(history),
      canCancel: open && !anySubmitted && (viewer.kind === 'coach' ? enrollment.subStatus !== 'graduated' : viewer.kind === 'admin' && !!viewer.manage),
      canClose: open && anySubmitted && viewer.kind === 'admin' && !!viewer.manage,
    };
  }
}
