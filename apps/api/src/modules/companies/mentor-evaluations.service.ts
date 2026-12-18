import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  ADMISSION_STAGE_LABELS,
  DEFAULT_STAGE_EVALUATOR,
  isEvaluatedStage,
  MENTOR_WORKSPACE_ROLES,
  type Answers,
  type EvaluatedStage,
  type EvaluationDetail,
  type MentorAssignment,
  type MentorDashboard,
  type MentorEvaluationQuery,
  type MentorEvaluationsPage,
  type MentorProgramRef,
  type MentorWorkspaceRole,
  type StageEvaluatorRole,
} from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { ApplicationsService } from '../admission/applications.service.js';
import { EvaluationsService, type StaffViewer } from '../admission/evaluations.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { ProgramsService } from '../programs/programs.module.js';

type Actor = { id: string; ip: string | null };
type Application = Awaited<ReturnType<ApplicationsService['submittedById']>>;
type Scope = { programs: MentorProgramRef[]; ids: string[]; byId: Map<string, MentorProgramRef> };

const NOT_FOUND = 'این ارزیابی پیدا نشد.';
const INACTIVE = 'این شرکت دیگر در مرحله‌ی پذیرش نیست.';

/**
 * Mentor & evaluator workspace › Evaluations (Mentor spec §3.4, P-06, P-39). A mentor or evaluator sees only the
 * applications whose current stage the admin gave to their role in a program they staff, plus the evaluations they
 * already did. Evaluation rules (current stage only, one per stage, frozen on submit) live in EvaluationsService.
 */
@Injectable()
export class MentorEvaluationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly programs: ProgramsService,
    private readonly applications: ApplicationsService,
    private readonly evaluations: EvaluationsService,
    private readonly users: UserDirectoryService,
  ) {}

  /** Programs where the user is a mentor or an evaluator, with the roles they hold in each. */
  private async scope(userId: string): Promise<Scope> {
    const byId = new Map<string, MentorProgramRef>();
    for (const role of MENTOR_WORKSPACE_ROLES) {
      for (const p of await this.programs.staffPrograms(userId, role)) {
        const ref = byId.get(p.id) ?? { id: p.id, title: p.title, roles: [] };
        ref.roles.push(role);
        byId.set(p.id, ref);
      }
    }
    const programs = [...byId.values()];
    return { programs, ids: programs.map((p) => p.id), byId };
  }

  private viewer(userId: string, scope: Scope, programId: string): StaffViewer {
    return { userId, roles: new Set<StageEvaluatorRole>(scope.byId.get(programId)?.roles ?? []) };
  }

  private async activeEnrollments(ids: string[]): Promise<Set<string>> {
    if (!ids.length) return new Set();
    const rows = await this.prisma.client.enrollment.findMany({ where: { id: { in: ids }, level: 'applicant', subStatus: 'active' }, select: { id: true } });
    return new Set(rows.map((r) => r.id));
  }

  /** Every assignment of the user: stages waiting on their role, and evaluations they started. */
  private async assignments(userId: string, scope: Scope): Promise<MentorAssignment[]> {
    const apps = await this.applications.submittedIn(scope.ids);
    const active = await this.activeEnrollments(apps.flatMap((a) => (a.enrollmentId ? [a.enrollmentId] : [])));
    const live = apps.filter((a) => a.enrollmentId && active.has(a.enrollmentId));
    const [positions, mine] = await Promise.all([this.evaluations.positions(live), this.evaluations.ofEvaluator(userId, scope.ids)]);
    const byApp = new Map(apps.map((a) => [a.id, a]));
    const companyIds = new Set(apps.map((a) => a.companyId));
    const takers = [...positions.values()].flatMap((p) => (p.draft && p.draft.evaluatorId !== userId ? [p.draft.evaluatorId] : []));
    const [companies, people] = await Promise.all([
      this.prisma.client.company.findMany({ where: { id: { in: [...companyIds] } }, select: { id: true, name: true } }),
      this.users.basics(takers),
    ]);
    const names = new Map(companies.map((c) => [c.id, c.name]));
    const base = (a: Application, role: MentorWorkspaceRole, stage: EvaluatedStage) => ({
      applicationId: a.id,
      company: { id: a.companyId, name: names.get(a.companyId) ?? '—' },
      programTitle: scope.byId.get(a.programId)?.title ?? '—',
      role,
      stage: { kind: stage, label: ADMISSION_STAGE_LABELS[stage].label },
    });
    const roleOf = (programId: string, r: StageEvaluatorRole | null): MentorWorkspaceRole | null =>
      r && (scope.byId.get(programId)?.roles as StageEvaluatorRole[] | undefined)?.includes(r) ? (r as MentorWorkspaceRole) : null;

    const out: MentorAssignment[] = [];
    // Waiting on the user's role: the current stage of an active applicant.
    for (const a of live) {
      const pos = positions.get(a.id)!;
      const cur = pos.stages.find((s) => s.state === 'current');
      if (!cur || !isEvaluatedStage(cur.kind)) continue;
      const role = roleOf(a.programId, cur.evaluatorRole);
      if (!role) continue;
      const draft = pos.draft && pos.draft.stage === cur.kind ? pos.draft : null;
      const own = draft?.evaluatorId === userId ? mine.find((e) => e.applicationId === a.id && e.stage === cur.kind) : undefined;
      out.push({
        ...base(a, role, cur.kind),
        status: draft ? (draft.evaluatorId === userId ? 'draft' : 'taken') : 'new',
        evaluationId: own?.id ?? null,
        takenBy: draft && draft.evaluatorId !== userId ? { id: draft.evaluatorId, fullName: people.get(draft.evaluatorId)?.fullName ?? '—' } : null,
        formMissing: !cur.formReady,
        at: own?.updatedAt ?? a.submittedAt?.toISOString() ?? null,
        score: null,
        scale: null,
        passed: null,
      });
    }
    // Done by the user: their submitted evaluations stay readable after the applicant moves on.
    for (const e of mine) {
      if (e.status !== 'submitted' || !isEvaluatedStage(e.stage)) continue;
      const a = byApp.get(e.applicationId);
      if (!a) continue;
      const roles = scope.byId.get(a.programId)?.roles ?? [];
      const usual = DEFAULT_STAGE_EVALUATOR[e.stage] as MentorWorkspaceRole;
      const role = roles.includes(usual) ? usual : (roles[0] ?? usual);
      out.push({ ...base(a, role, e.stage), status: 'submitted', evaluationId: e.id, takenBy: null, formMissing: false, at: e.submittedAt, score: e.score, scale: e.scale, passed: e.passed });
    }
    return out;
  }

  private static counts(rows: MentorAssignment[]) {
    return { todo: rows.filter((r) => r.status !== 'submitted').length, done: rows.filter((r) => r.status === 'submitted').length, drafts: rows.filter((r) => r.status === 'draft').length };
  }

  /** Oldest waiting first (fair queue); own drafts ahead of new ones; colleagues' drafts last. */
  private static queue(rows: MentorAssignment[]): MentorAssignment[] {
    const rank = { draft: 0, new: 1, taken: 2, submitted: 3 } as const;
    return rows.filter((r) => r.status !== 'submitted').sort((a, b) => rank[a.status] - rank[b.status] || (a.at ?? '').localeCompare(b.at ?? ''));
  }

  private static done(rows: MentorAssignment[]): MentorAssignment[] {
    return rows.filter((r) => r.status === 'submitted').sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''));
  }

  async page(userId: string, q: MentorEvaluationQuery): Promise<MentorEvaluationsPage> {
    const scope = await this.scope(userId);
    const narrowed: Scope = q.program !== 'all' && scope.byId.has(q.program) ? { ...scope, ids: [q.program] } : scope;
    const term = q.q.toLowerCase();
    const all = (await this.assignments(userId, narrowed)).filter((r) => (term ? r.company.name.toLowerCase().includes(term) : true));
    return { rows: q.filter === 'done' ? MentorEvaluationsService.done(all) : MentorEvaluationsService.queue(all), counts: MentorEvaluationsService.counts(all), programs: scope.programs };
  }

  async dashboard(userId: string): Promise<MentorDashboard> {
    const scope = await this.scope(userId);
    const [all, me] = await Promise.all([this.assignments(userId, scope), this.users.basics([userId])]);
    return {
      you: { fullName: me.get(userId)?.fullName ?? null },
      programs: scope.programs,
      counts: MentorEvaluationsService.counts(all),
      pending: MentorEvaluationsService.queue(all).slice(0, 6),
      recent: MentorEvaluationsService.done(all).slice(0, 5),
    };
  }

  // ── one application / evaluation ────────────────────────────────────────────

  /**
   * A submitted application the user may work on: in a program they staff as mentor/evaluator, and either its
   * current stage is their role's or they already evaluated it. Anything else is "not found" (no probing).
   */
  private async application(userId: string, applicationId: string): Promise<{ app: Application; scope: Scope; active: boolean }> {
    const scope = await this.scope(userId);
    const app = await this.applications.submittedById(applicationId).catch(() => null);
    if (!app || !scope.byId.has(app.programId)) throw new NotFoundException(NOT_FOUND);
    const active = app.enrollmentId ? (await this.activeEnrollments([app.enrollmentId])).has(app.enrollmentId) : false;
    const viewer = this.viewer(userId, scope, app.programId);
    const progress = await this.evaluations.progress(app, viewer);
    const theirsNow = active && progress.some((s) => s.state === 'current' && s.yours);
    const touched = progress.some((s) => s.evaluation?.mine);
    if (!theirsNow && !touched) throw new NotFoundException(NOT_FOUND);
    return { app, scope, active };
  }

  async start(actor: Actor, applicationId: string, stage: EvaluatedStage): Promise<{ id: string }> {
    const { app, scope, active } = await this.application(actor.id, applicationId);
    if (!active) throw new BadRequestException(INACTIVE);
    return { id: await this.evaluations.start(actor, app, stage, this.viewer(actor.id, scope, app.programId)) };
  }

  /** Only the user's own evaluations open here; colleagues' results appear as read-only context inside them. */
  private async own(userId: string, evaluationId: string) {
    const { evaluation } = await this.evaluations.find(evaluationId).catch(() => {
      throw new NotFoundException(NOT_FOUND);
    });
    if (evaluation.evaluatorId !== userId) throw new NotFoundException(NOT_FOUND);
    return this.application(userId, evaluation.applicationId);
  }

  async detail(userId: string, evaluationId: string): Promise<EvaluationDetail> {
    const { app, scope, active } = await this.own(userId, evaluationId);
    const company = await this.prisma.client.company.findUnique({ where: { id: app.companyId }, select: { name: true } });
    const d = await this.evaluations.detail(evaluationId, this.viewer(userId, scope, app.programId), { companyName: company?.name ?? '—', programTitle: scope.byId.get(app.programId)?.title ?? '—' });
    return { ...d, editable: d.editable && active };
  }

  async save(actor: Actor, evaluationId: string, input: { answers: Answers; comment: string; expectedUpdatedAt: string }): Promise<{ updatedAt: string }> {
    const { active } = await this.own(actor.id, evaluationId);
    if (!active) throw new BadRequestException(INACTIVE);
    const row = await this.evaluations.save(actor, evaluationId, input);
    return { updatedAt: row.updatedAt.toISOString() };
  }

  async submit(actor: Actor, evaluationId: string, expectedUpdatedAt: string): Promise<EvaluationDetail> {
    const { active } = await this.own(actor.id, evaluationId);
    if (!active) throw new BadRequestException(INACTIVE);
    await this.evaluations.submit(actor, evaluationId, expectedUpdatedAt);
    return this.detail(actor.id, evaluationId);
  }

  async discard(actor: Actor, evaluationId: string, expectedUpdatedAt: string): Promise<{ ok: true }> {
    await this.own(actor.id, evaluationId);
    await this.evaluations.discard(actor, evaluationId, expectedUpdatedAt);
    return { ok: true };
  }

  /** A file of the application, for the user who evaluates it (Mentor spec §3.4: access to application documents). */
  async file(userId: string, applicationId: string, fileId: string) {
    const { app } = await this.application(userId, applicationId);
    return this.evaluations.openApplicationFile(app, fileId);
  }
}
