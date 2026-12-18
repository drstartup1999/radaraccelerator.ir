import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  ADMISSION_STAGE_LABELS,
  companyProfileSchema,
  type Answers,
  type CouncilAdmissionPage,
  type CouncilApplicantDetail,
  type CouncilApplicantRow,
  type CouncilDashboard,
  type CouncilFilter,
  type CouncilQuery,
  type EvaluationDetail,
  type MemberRole,
} from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { ApplicationsService } from '../admission/applications.service.js';
import { CouncilService, type CouncilState } from '../admission/council.service.js';
import { EvaluationsService } from '../admission/evaluations.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { ProgramsService } from '../programs/programs.module.js';

type Actor = { id: string; ip: string | null };
type Application = Awaited<ReturnType<ApplicationsService['submittedById']>>;
type Scope = { programs: { id: string; title: string }[]; ids: string[]; titles: Map<string, string> };

const NOT_FOUND = 'این پرونده پیدا نشد.';
const CLOSED = 'ارزیابی شورا برای این متقاضی بسته است.';

/**
 * Strategic Council workspace › Admission & Applicant Evaluation (Council spec §3.2, P-40). Council members of a
 * program see its applicants from the council stage on: the whole file (profile, team, application, every earlier
 * result with its summary), each member's progress, their own independent evaluation and the automatic result.
 */
@Injectable()
export class CouncilWorkspaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly programs: ProgramsService,
    private readonly applications: ApplicationsService,
    private readonly evaluations: EvaluationsService,
    private readonly council: CouncilService,
    private readonly users: UserDirectoryService,
  ) {}

  private async scope(userId: string): Promise<Scope> {
    const programs = await this.programs.staffPrograms(userId, 'council');
    return { programs, ids: programs.map((p) => p.id), titles: new Map(programs.map((p) => [p.id, p.title])) };
  }

  private async active(enrollmentId: string | null): Promise<boolean> {
    if (!enrollmentId) return false;
    return !!(await this.prisma.client.enrollment.findFirst({ where: { id: enrollmentId, level: 'applicant', subStatus: 'active' }, select: { id: true } }));
  }

  /** Applicants at the council stage (active) or with a council result, in the member's programs. */
  private async rows(userId: string, scope: Scope): Promise<(CouncilApplicantRow & { bucket: CouncilFilter; sortAt: string })[]> {
    const apps = await this.applications.submittedIn(scope.ids);
    const enrollments = await this.prisma.client.enrollment.findMany({ where: { id: { in: apps.flatMap((a) => (a.enrollmentId ? [a.enrollmentId] : [])) }, level: 'applicant', subStatus: 'active' }, select: { id: true } });
    const live = new Set(enrollments.map((e) => e.id));
    const states = await this.council.states(apps);
    const shown = apps.filter((a) => {
      const st = states.get(a.id)!;
      return st.result || (st.open && a.enrollmentId && live.has(a.enrollmentId));
    });
    const companies = await this.prisma.client.company.findMany({ where: { id: { in: shown.map((a) => a.companyId) } }, select: { id: true, name: true } });
    const names = new Map(companies.map((c) => [c.id, c.name]));
    return shown.map((a) => {
      const st = states.get(a.id)!;
      const you = CouncilService.memberState(st, userId);
      const member = st.memberIds.includes(userId);
      const bucket: CouncilFilter = st.result ? 'decided' : member && you !== 'submitted' ? 'todo' : 'waiting';
      return {
        applicationId: a.id,
        company: { id: a.companyId, name: names.get(a.companyId) ?? '—' },
        programTitle: scope.titles.get(a.programId) ?? '—',
        reachedAt: st.reachedAt?.toISOString() ?? null,
        you,
        submitted: st.evaluations.filter((e) => e.status === 'submitted').length,
        members: st.memberIds.length,
        formReady: !!st.formVersionId,
        result: st.result ? { score: Number(st.result.score), outcome: st.result.outcome } : null,
        bucket,
        sortAt: st.result?.computedAt.toISOString() ?? st.reachedAt?.toISOString() ?? '',
      };
    });
  }

  private static order(rows: (CouncilApplicantRow & { bucket: CouncilFilter; sortAt: string })[], filter: CouncilFilter) {
    const list = rows.filter((r) => r.bucket === filter);
    // Waiting queues: oldest first (fair order); decided: newest result first.
    list.sort((a, b) => (filter === 'decided' ? b.sortAt.localeCompare(a.sortAt) : a.sortAt.localeCompare(b.sortAt)));
    return list.map(({ bucket: _b, sortAt: _s, ...r }) => r);
  }

  private static counts(rows: { bucket: CouncilFilter }[]): Record<CouncilFilter, number> {
    return { todo: rows.filter((r) => r.bucket === 'todo').length, waiting: rows.filter((r) => r.bucket === 'waiting').length, decided: rows.filter((r) => r.bucket === 'decided').length };
  }

  async page(userId: string, q: CouncilQuery): Promise<CouncilAdmissionPage> {
    const scope = await this.scope(userId);
    const narrowed = q.program !== 'all' && scope.titles.has(q.program) ? { ...scope, ids: [q.program] } : scope;
    const term = q.q.toLowerCase();
    const all = (await this.rows(userId, narrowed)).filter((r) => (term ? r.company.name.toLowerCase().includes(term) : true));
    return { rows: CouncilWorkspaceService.order(all, q.filter), counts: CouncilWorkspaceService.counts(all), programs: scope.programs };
  }

  async dashboard(userId: string): Promise<CouncilDashboard> {
    const scope = await this.scope(userId);
    const [all, me] = await Promise.all([this.rows(userId, scope), this.users.basics([userId])]);
    return {
      you: { fullName: me.get(userId)?.fullName ?? null },
      programs: scope.programs,
      counts: CouncilWorkspaceService.counts(all),
      todo: CouncilWorkspaceService.order(all, 'todo').slice(0, 6),
      recent: CouncilWorkspaceService.order(all, 'decided').slice(0, 5),
    };
  }

  // ── one applicant ───────────────────────────────────────────────────────────

  /** An application the member may open: in their programs, at the council stage or with a council result. */
  private async application(userId: string, applicationId: string): Promise<{ app: Application; scope: Scope; st: CouncilState; active: boolean }> {
    const scope = await this.scope(userId);
    const app = await this.applications.submittedById(applicationId).catch(() => null);
    if (!app || !scope.titles.has(app.programId)) throw new NotFoundException(NOT_FOUND);
    const [st, active] = await Promise.all([this.council.state(app), this.active(app.enrollmentId)]);
    if (!st.result && !(st.open && active)) throw new NotFoundException(NOT_FOUND);
    return { app, scope, st, active };
  }

  async detail(userId: string, applicationId: string): Promise<CouncilApplicantDetail> {
    const { app, scope, st, active } = await this.application(userId, applicationId);
    const [company, view, earlier, members, form, result] = await Promise.all([
      this.prisma.client.company.findUnique({ where: { id: app.companyId }, select: { name: true } }),
      this.evaluations.applicationView(app),
      this.evaluations.submittedWithComments(app, userId),
      this.council.members(st, userId),
      st.formVersionId ? this.council.form(st.formVersionId) : null,
      st.result ? this.council.resultView(st.result) : null,
    ]);
    const snap = (app.profileSnapshot ?? {}) as { profile?: unknown; team?: unknown };
    const profile = companyProfileSchema.safeParse(snap.profile);
    const mine = st.evaluations.find((e) => e.memberId === userId) ?? null;
    return {
      applicationId: app.id,
      company: { id: app.companyId, name: company?.name ?? '—' },
      programTitle: scope.titles.get(app.programId) ?? '—',
      submittedAt: app.submittedAt?.toISOString() ?? null,
      profile: profile.success ? profile.data : null,
      team: Array.isArray(snap.team) ? (snap.team as { fullName: string; title: string | null; role: MemberRole }[]) : [],
      application: view,
      earlier,
      members,
      form: form ? { name: form.name, version: form.number } : null,
      thresholds: st.thresholds,
      open: st.open && active && !st.result,
      myEvaluationId: mine?.id ?? null,
      canStart: !mine && st.memberIds.includes(userId) && st.open && active && !st.result && !!st.formVersionId,
      result,
    };
  }

  async start(actor: Actor, applicationId: string): Promise<{ id: string }> {
    const { app, active } = await this.application(actor.id, applicationId);
    if (!active) throw new BadRequestException(CLOSED);
    return { id: await this.council.start(actor, app) };
  }

  async file(userId: string, applicationId: string, fileId: string) {
    const { app } = await this.application(userId, applicationId);
    return this.evaluations.openApplicationFile(app, fileId);
  }

  // ── the member's own evaluation ─────────────────────────────────────────────

  private async own(userId: string, evaluationId: string) {
    const { evaluation } = await this.council.find(evaluationId).catch(() => {
      throw new NotFoundException(NOT_FOUND);
    });
    if (evaluation.memberId !== userId) throw new NotFoundException(NOT_FOUND);
    return { evaluation, ...(await this.application(userId, evaluation.applicationId)) };
  }

  async evaluation(userId: string, evaluationId: string): Promise<EvaluationDetail> {
    const { evaluation: e, app, scope, st, active } = await this.own(userId, evaluationId);
    const [form, company, view, earlier, me] = await Promise.all([
      this.council.form(e.formVersionId),
      this.prisma.client.company.findUnique({ where: { id: app.companyId }, select: { name: true } }),
      this.evaluations.applicationView(app),
      this.evaluations.submittedWithComments(app, userId),
      this.users.basics([userId]),
    ]);
    if (!form) throw new NotFoundException('فرم این ارزیابی پیدا نشد.');
    return {
      id: e.id,
      stage: 'council',
      status: e.status,
      evaluator: { id: userId, fullName: me.get(userId)?.fullName ?? '—' },
      score: e.score === null ? null : Number(e.score),
      passScore: null,
      passed: null,
      scale: form.definition.scoring,
      submittedAt: e.submittedAt?.toISOString() ?? null,
      updatedAt: e.updatedAt.toISOString(),
      mine: true,
      applicationId: app.id,
      company: { id: app.companyId, name: company?.name ?? '—' },
      programTitle: scope.titles.get(app.programId) ?? '—',
      stageLabel: ADMISSION_STAGE_LABELS.council.label,
      form: { name: form.name, version: form.number, definition: form.definition },
      answers: (e.answers ?? {}) as Answers,
      comment: e.comment,
      commentLabel: this.council.commentLabel(),
      editable: e.status === 'draft' && active && st.open && !st.result,
      application: view,
      earlier,
      thresholds: st.thresholds,
    };
  }

  async save(actor: Actor, evaluationId: string, input: { answers: Answers; comment: string; expectedUpdatedAt: string }): Promise<{ updatedAt: string }> {
    const { active, st } = await this.own(actor.id, evaluationId);
    if (!active || st.result) throw new BadRequestException(CLOSED);
    const row = await this.council.save(actor, evaluationId, input);
    return { updatedAt: row.updatedAt.toISOString() };
  }

  async submit(actor: Actor, evaluationId: string, expectedUpdatedAt: string): Promise<EvaluationDetail> {
    const { active, st } = await this.own(actor.id, evaluationId);
    if (!active || st.result) throw new BadRequestException(CLOSED);
    await this.council.submit(actor, evaluationId, expectedUpdatedAt);
    return this.evaluation(actor.id, evaluationId);
  }

  async discard(actor: Actor, evaluationId: string, expectedUpdatedAt: string): Promise<{ applicationId: string }> {
    const { app } = await this.own(actor.id, evaluationId);
    await this.council.discard(actor, evaluationId, expectedUpdatedAt);
    return { applicationId: app.id };
  }
}
