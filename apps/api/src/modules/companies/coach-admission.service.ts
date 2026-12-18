import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  type ConditionReviewInput,
  ADMISSION_STAGE_LABELS,
  isEvaluatedStage,
  type Answers,
  type CoachAdmissionPage,
  type CoachAdmissionQuery,
  type CoachAdmissionRow,
  type CoachAdmissionView,
  type EvaluatedStage,
  type EvaluationDetail,
  type StageEvaluatorRole,
} from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { ApplicationsService } from '../admission/applications.service.js';
import { CouncilService } from '../admission/council.service.js';
import { DecisionsService } from '../admission/decisions.service.js';
import { AuditService } from '../audit/audit.service.js';
import { EvaluationsService, type StaffViewer } from '../admission/evaluations.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { ProgramsService } from '../programs/programs.module.js';

type Actor = { id: string; ip: string | null };
type Application = Awaited<ReturnType<ApplicationsService['submittedById']>>;
const COACH: ReadonlySet<StageEvaluatorRole> = new Set(['coach']);

/**
 * Coach workspace › Admission & Evaluation (Coach spec §3.3, P-38). The coach sees the applicants of the programs
 * they coach, evaluates the stages the admin gave to coaches (CV review and initial interview by default) and sends
 * follow-up requests for missing documents or information. Decisions stay with the admin and the council.
 */
@Injectable()
export class CoachAdmissionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly programs: ProgramsService,
    private readonly applications: ApplicationsService,
    private readonly evaluations: EvaluationsService,
    private readonly users: UserDirectoryService,
    private readonly council: CouncilService,
    private readonly decisions: DecisionsService,
    private readonly audit: AuditService,
  ) {}

  private viewer(userId: string): StaffViewer {
    return { userId, roles: COACH };
  }

  private async scope(userId: string) {
    const programs = await this.programs.staffPrograms(userId, 'coach');
    return { programs, programIds: programs.map((p) => p.id), titles: new Map(programs.map((p) => [p.id, p.title])) };
  }

  /** Enrollments by id that are still active applicants (evaluation only happens then). */
  private async activeApplicants(enrollmentIds: string[]) {
    if (!enrollmentIds.length) return new Map<string, { coaches: string[] }>();
    const rows = await this.prisma.client.enrollment.findMany({
      where: { id: { in: enrollmentIds }, level: 'applicant', subStatus: 'active' },
      include: { coaches: { where: { untilAt: null }, select: { coachUserId: true } } },
    });
    return new Map(rows.map((r) => [r.id, { coaches: r.coaches.map((c) => c.coachUserId) }]));
  }

  /** A submitted application in one of the coach's programs. */
  private async application(userId: string, applicationId: string, opts: { active: boolean }) {
    const s = await this.scope(userId);
    const app = await this.applications.submittedById(applicationId);
    if (!s.programIds.includes(app.programId)) throw new NotFoundException('این درخواست پیدا نشد.');
    const active = app.enrollmentId ? (await this.activeApplicants([app.enrollmentId])).has(app.enrollmentId) : false;
    if (opts.active && !active) throw new BadRequestException('این شرکت دیگر در مرحله‌ی پذیرش نیست.');
    return { app, active, programTitle: s.titles.get(app.programId) ?? '—' };
  }

  private async companyName(id: string) {
    const c = await this.prisma.client.company.findUnique({ where: { id }, select: { name: true } });
    return c?.name ?? '—';
  }

  // ── overview (§3.3 A) ───────────────────────────────────────────────────────

  async page(userId: string, q: CoachAdmissionQuery): Promise<CoachAdmissionPage> {
    const { programs, programIds, titles } = await this.scope(userId);
    const inScope = q.program !== 'all' && programIds.includes(q.program) ? [q.program] : programIds;
    const apps = await this.applications.submittedIn(inScope);
    const enrollments = await this.activeApplicants(apps.flatMap((a) => (a.enrollmentId ? [a.enrollmentId] : [])));
    const live = apps.filter((a) => a.enrollmentId && enrollments.has(a.enrollmentId));
    const [positions, openCounts, companies, drafts] = await Promise.all([
      this.evaluations.positions(live),
      this.evaluations.openRequestCounts(live.map((a) => a.id)),
      this.prisma.client.company.findMany({ where: { id: { in: live.map((a) => a.companyId) } }, select: { id: true, name: true } }),
      this.evaluations.drafts(userId, programIds),
    ]);
    const names = new Map(companies.map((c) => [c.id, c.name]));
    const people = await this.users.basics([...positions.values()].flatMap((p) => (p.draft ? [p.draft.evaluatorId] : [])));

    const all: (CoachAdmissionRow & { bucket: 'todo' | 'others' | 'held' | null })[] = live.map((a) => {
      const pos = positions.get(a.id)!;
      const idx = pos.stages.findIndex((s) => s.state === 'current' || s.state === 'held');
      const cur = idx >= 0 ? pos.stages[idx]! : null;
      const coachStage = !!cur && cur.state === 'current' && cur.evaluatorRole === 'coach' && isEvaluatedStage(cur.kind);
      const draftHere = pos.draft && cur && pos.draft.stage === cur.kind ? pos.draft : null;
      return {
        applicationId: a.id,
        company: { id: a.companyId, name: names.get(a.companyId) ?? '—' },
        programTitle: titles.get(a.programId) ?? '—',
        submittedAt: a.submittedAt?.toISOString() ?? null,
        current: cur ? { kind: cur.kind, label: ADMISSION_STAGE_LABELS[cur.kind].label, state: cur.state } : null,
        doneCount: pos.stages.filter((s) => s.state === 'done').length,
        stageCount: pos.stages.length,
        actionable: coachStage && cur.formReady && !(draftHere && draftHere.evaluatorId !== userId),
        inProgressBy: draftHere && draftHere.evaluatorId !== userId ? { id: draftHere.evaluatorId, fullName: people.get(draftHere.evaluatorId)?.fullName ?? '—' } : null,
        continuing: draftHere?.evaluatorId === userId,
        mine: enrollments.get(a.enrollmentId!)!.coaches.includes(userId),
        openRequests: openCounts.get(a.id) ?? 0,
        formMissing: coachStage && !cur.formReady,
        bucket: cur?.state === 'held' ? 'held' : coachStage ? 'todo' : cur ? 'others' : null,
      };
    });

    const term = q.q.toLowerCase();
    const filtered = all.filter((r) => (q.mine === '1' ? r.mine : true) && (term ? r.company.name.toLowerCase().includes(term) : true));
    const rows = filtered.filter((r) => q.filter === 'all' || r.bucket === q.filter);
    if (q.filter !== 'todo') rows.reverse(); // newest first, except the to-do queue (oldest waiting first)
    const count = (b: 'todo' | 'others' | 'held') => filtered.filter((r) => r.bucket === b).length;
    const draftApps = drafts.length ? await this.prisma.client.application.findMany({ where: { id: { in: drafts.map((d) => d.applicationId) } }, select: { id: true, companyId: true } }) : [];
    const draftNames = new Map((await this.prisma.client.company.findMany({ where: { id: { in: draftApps.map((d) => d.companyId) } }, select: { id: true, name: true } })).map((c) => [c.id, c.name]));
    const draftCompany = new Map(draftApps.map((d) => [d.id, d.companyId]));

    return {
      rows: rows.map(({ bucket: _b, ...r }) => r),
      counts: {
        todo: count('todo'),
        others: count('others'),
        held: count('held'),
        all: filtered.length,
        drafts: drafts.length,
        openRequests: filtered.reduce((n, r) => n + r.openRequests, 0),
      },
      programs,
      myDrafts: drafts.map((d) => {
        const companyId = draftCompany.get(d.applicationId) ?? '';
        return { id: d.id, applicationId: d.applicationId, company: { id: companyId, name: draftNames.get(companyId) ?? '—' }, stageLabel: ADMISSION_STAGE_LABELS[d.stage].label, updatedAt: d.updatedAt.toISOString() };
      }),
    };
  }

  /** Admission section of the company overview: stages, results and follow-up requests (§3.3 A–C). */
  async view(userId: string, companyId: string): Promise<CoachAdmissionView | null> {
    const { programIds, titles } = await this.scope(userId);
    const apps = await this.applications.submittedIn(programIds, [companyId]);
    const app = apps[apps.length - 1];
    if (!app) return null;
    const active = app.enrollmentId ? (await this.activeApplicants([app.enrollmentId])).has(app.enrollmentId) : false;
    const [stages, requests, council, decision] = await Promise.all([this.evaluations.progress(app, this.viewer(userId)), this.evaluations.requests({ applicationId: app.id }, titles), this.council.state(app), this.decisions.decisionOf(app.id)]);
    // The coach joins the final interview and follows up conditions (Council spec §3.2), so sees the council's progress and result.
    for (const s of stages) {
      if (s.kind !== 'council') continue;
      s.council = {
        submitted: council.evaluations.filter((e) => e.status === 'submitted').length,
        members: council.memberIds.length,
        result: council.result ? { score: Number(council.result.score), outcome: council.result.outcome } : null,
      };
    }
    return {
      applicationId: app.id,
      programId: app.programId,
      programTitle: titles.get(app.programId) ?? '—',
      submittedAt: app.submittedAt?.toISOString() ?? null,
      active,
      stages,
      requests,
      canRequest: active,
      decision: decision ? await this.decisions.view(decision) : null,
    };
  }

  // ── evaluations (§3.3 B.1–2) ────────────────────────────────────────────────

  async start(actor: Actor, applicationId: string, stage: EvaluatedStage): Promise<{ id: string }> {
    const { app } = await this.application(actor.id, applicationId, { active: true });
    return { id: await this.evaluations.start(actor, app, stage, this.viewer(actor.id)) };
  }

  private async owned(userId: string, evaluationId: string): Promise<{ app: Application; programTitle: string; active: boolean }> {
    const { application } = await this.evaluations.find(evaluationId);
    return this.application(userId, application.id, { active: false });
  }

  async detail(userId: string, evaluationId: string): Promise<EvaluationDetail> {
    const { app, programTitle, active } = await this.owned(userId, evaluationId);
    const d = await this.evaluations.detail(evaluationId, this.viewer(userId), { companyName: await this.companyName(app.companyId), programTitle });
    return { ...d, editable: d.editable && active };
  }

  async save(actor: Actor, evaluationId: string, input: { answers: Answers; comment: string; expectedUpdatedAt: string }): Promise<{ updatedAt: string }> {
    const { active } = await this.owned(actor.id, evaluationId);
    if (!active) throw new BadRequestException('این شرکت دیگر در مرحله‌ی پذیرش نیست.');
    const row = await this.evaluations.save(actor, evaluationId, input);
    return { updatedAt: row.updatedAt.toISOString() };
  }

  async submit(actor: Actor, evaluationId: string, expectedUpdatedAt: string): Promise<EvaluationDetail> {
    const { active } = await this.owned(actor.id, evaluationId);
    if (!active) throw new BadRequestException('این شرکت دیگر در مرحله‌ی پذیرش نیست.');
    await this.evaluations.submit(actor, evaluationId, expectedUpdatedAt);
    return this.detail(actor.id, evaluationId);
  }

  async discard(actor: Actor, evaluationId: string, expectedUpdatedAt: string): Promise<{ companyId: string }> {
    const { app } = await this.owned(actor.id, evaluationId);
    await this.evaluations.discard(actor, evaluationId, expectedUpdatedAt);
    return { companyId: app.companyId };
  }

  // ── follow-up (§3.3 B.3) ────────────────────────────────────────────────────

  async request(actor: Actor, applicationId: string, body: string): Promise<CoachAdmissionView | null> {
    const { app } = await this.application(actor.id, applicationId, { active: true });
    await this.evaluations.createRequest(actor, app, body);
    return this.view(actor.id, app.companyId);
  }

  async closeRequest(actor: Actor, applicationId: string, requestId: string): Promise<CoachAdmissionView | null> {
    const { app } = await this.application(actor.id, applicationId, { active: false });
    await this.evaluations.closeRequest(actor, app.id, requestId);
    return this.view(actor.id, app.companyId);
  }

  // ── conditions of a conditional admission (Council spec §3.2, Company spec §16) ─

  /**
   * A coach of the program verifies one submitted condition, or asks for a correction. When the last condition is
   * met, the company becomes an accepted participant in the same transaction (no second council review).
   */
  async reviewCondition(actor: Actor, applicationId: string, conditionId: string, input: ConditionReviewInput): Promise<CoachAdmissionView | null> {
    const { app } = await this.application(actor.id, applicationId, { active: true });
    let met = false;
    await this.prisma.client.$transaction(async (tx) => {
      const r = await this.decisions.reviewCondition(tx, app.id, conditionId, { ...input, actorId: actor.id });
      if (!r.allMet) return;
      met = true;
      const e = await tx.enrollment.findUnique({ where: { id: app.enrollmentId! } });
      if (!e || e.level !== 'applicant' || e.subStatus !== 'active') throw new BadRequestException('این شرکت دیگر متقاضی فعال این برنامه نیست.');
      await tx.enrollment.update({ where: { id: e.id }, data: { level: 'accepted', subStatus: 'active' } });
      await tx.lifecycleHistory.create({ data: { enrollmentId: e.id, fromState: 'applicant:active', toState: 'accepted:active', actorId: actor.id, reason: 'admission.conditions_met' } });
      await this.decisions.markMet(tx, r.decisionId);
    });
    await this.audit.record({ actorId: actor.id, action: 'admission.condition_reviewed', entityType: 'application', entityId: app.id, ip: actor.ip, data: { conditionId, verdict: input.verdict, allMet: met } });
    return this.view(actor.id, app.companyId);
  }
}
