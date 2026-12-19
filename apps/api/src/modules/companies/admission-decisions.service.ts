import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  ADMISSION_STAGE_LABELS,
  APPLICANT_FILTER_STANDINGS,
  APPLICANT_FILTERS,
  companyProfileSchema,
  type AdminApplicantDetail,
  type AdminApplicantRow,
  type AdminApplicantsPage,
  type AnnounceInput,
  type ApplicantAction,
  type ApplicantFilter,
  type ApplicantQuery,
  type ApplicantStanding,
  type CouncilOutcome,
  type HeldDecisionInput,
  type MemberRole,
} from '@radar/contracts';
import { Prisma } from '@radar/db';
import { DomainEvents } from '../../core/events.js';
import { PrismaService } from '../../core/prisma.service.js';
import { AccessService } from '../access/access.service.js';
import { ApplicationsService } from '../admission/applications.service.js';
import { CouncilService, type CouncilState } from '../admission/council.service.js';
import { DecisionsService } from '../admission/decisions.service.js';
import { EvaluationsService } from '../admission/evaluations.service.js';
import { AuditService } from '../audit/audit.service.js';
import { ProgramsService } from '../programs/programs.module.js';

type Actor = { id: string; ip: string | null };
type Application = Awaited<ReturnType<ApplicationsService['submittedById']>>;
type Positions = Awaited<ReturnType<EvaluationsService['positions']>>;
type Decisions = Awaited<ReturnType<DecisionsService['decisionsOf']>>;

const NOT_FOUND = 'این متقاضی پیدا نشد.';
const LEVEL_AFTER: Record<CouncilOutcome, { level: 'accepted' | 'applicant'; subStatus: 'active' | 'rejected' }> = {
  accepted: { level: 'accepted', subStatus: 'active' },
  conditional: { level: 'applicant', subStatus: 'active' },
  rejected: { level: 'applicant', subStatus: 'rejected' },
};

/**
 * Admin › Programs › Applicants (Admin spec §4.3 B, P-41). The admin sees every submitted application of a program
 * with all internal results, and acts only where the process needs a person: a held stage (continue or reject), a
 * council that cannot finish (close it with the submitted evaluations) and announcing the outcome. Announcing moves
 * the enrollment (this module owns it) in the same transaction as the decision (admission module).
 */
@Injectable()
export class AdmissionDecisionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly programs: ProgramsService,
    private readonly applications: ApplicationsService,
    private readonly evaluations: EvaluationsService,
    private readonly council: CouncilService,
    private readonly decisions: DecisionsService,
    private readonly audit: AuditService,
    private readonly events: DomainEvents,
  ) {}

  private async program(id: string): Promise<{ id: string; title: string }> {
    const p = await this.programs.adminSummary(id);
    if (!p) throw new NotFoundException('این برنامه پیدا نشد.');
    return { id: p.id, title: p.title };
  }

  private standing(app: Application, pos: Positions, councils: Map<string, CouncilState>, decisions: Decisions): ApplicantStanding {
    if (decisions.some((d) => d.applicationId === app.id)) return 'announced';
    const stages = pos.get(app.id)?.stages ?? [];
    if (stages.some((s) => s.state === 'held')) return 'held';
    const st = councils.get(app.id);
    if (st?.result) return 'ready';
    if (st?.open) return 'council';
    return 'in_progress';
  }

  private stageOf(app: Application, pos: Positions): { kind: AdmissionStageKind; label: string } | null {
    const s = (pos.get(app.id)?.stages ?? []).find((x) => x.state === 'held' || x.state === 'current');
    return s ? { kind: s.kind, label: ADMISSION_STAGE_LABELS[s.kind].label } : null;
  }

  async list(programId: string, query: ApplicantQuery): Promise<AdminApplicantsPage> {
    const program = await this.program(programId);
    const apps = await this.applications.submittedIn([programId]);
    const [pos, councils, decisions, companies] = await Promise.all([
      this.evaluations.positions(apps),
      this.council.states(apps),
      this.decisions.decisionsOf(apps.map((a) => a.id)),
      this.prisma.client.company.findMany({ where: { id: { in: apps.map((a) => a.companyId) } }, select: { id: true, name: true } }),
    ]);
    const names = new Map(companies.map((c) => [c.id, c.name]));
    const all: AdminApplicantRow[] = apps.map((a) => {
      const st = councils.get(a.id)!;
      const d = decisions.find((x) => x.applicationId === a.id);
      const standing = this.standing(a, pos, councils, decisions);
      return {
        applicationId: a.id,
        company: { id: a.companyId, name: names.get(a.companyId) ?? '—' },
        submittedAt: a.submittedAt?.toISOString() ?? null,
        standing,
        stage: standing === 'announced' || standing === 'ready' ? null : this.stageOf(a, pos),
        council: st.open || st.result ? { submitted: st.evaluations.filter((e) => e.status === 'submitted').length, members: st.memberIds.length } : null,
        result: st.result ? { score: Number(st.result.score), outcome: st.result.outcome } : null,
        decision: d ? { outcome: d.outcome, announcedAt: d.announcedAt.toISOString(), conditionsOpen: d.conditions.filter((c) => c.status !== 'met').length } : null,
      };
    });
    const q = query.q.toLowerCase();
    const counts = Object.fromEntries(APPLICANT_FILTERS.map((f) => [f, all.filter((r) => APPLICANT_FILTER_STANDINGS[f].includes(r.standing)).length])) as Record<ApplicantFilter, number>;
    const outcomes: Record<CouncilOutcome, number> = { accepted: 0, conditional: 0, rejected: 0 };
    for (const d of decisions) outcomes[d.outcome] += 1;
    const order: Record<ApplicantStanding, number> = { held: 0, ready: 1, council: 2, in_progress: 3, announced: 4 };
    const rows = all
      .filter((r) => APPLICANT_FILTER_STANDINGS[query.filter].includes(r.standing) && (!q || r.company.name.toLowerCase().includes(q)))
      .sort((a, b) => order[a.standing] - order[b.standing] || (b.decision?.announcedAt ?? '').localeCompare(a.decision?.announcedAt ?? '') || (a.submittedAt ?? '').localeCompare(b.submittedAt ?? ''));
    return { program, rows, counts, outcomes };
  }

  private async application(programId: string, applicationId: string): Promise<Application> {
    const app = await this.applications.submittedById(applicationId).catch(() => null);
    if (!app || app.programId !== programId) throw new NotFoundException(NOT_FOUND);
    return app;
  }

  async detail(userId: string, programId: string, applicationId: string): Promise<AdminApplicantDetail> {
    const program = await this.program(programId);
    const app = await this.application(programId, applicationId);
    const [pos, st, decision, held, company, view, stages, evaluations, canManage] = await Promise.all([
      this.evaluations.positions([app]),
      this.council.state(app),
      this.decisions.decisionOf(app.id),
      this.decisions.heldOf([app.id]),
      this.prisma.client.company.findUnique({ where: { id: app.companyId }, select: { name: true } }),
      this.evaluations.applicationView(app),
      this.evaluations.progress(app, { userId, roles: new Set() }),
      this.evaluations.submittedWithComments(app, userId),
      this.access.can(userId, 'programs.manage'),
    ]);
    const councils = new Map([[app.id, st]]);
    const standing = this.standing(app, pos, councils, decision ? [decision] : []);
    const heldStage = stages.find((s) => s.state === 'held');
    const [members, result, comments, decisionView, heldViews] = await Promise.all([
      this.council.members(st, userId),
      st.result ? this.council.resultView(st.result) : null,
      this.council.comments(st),
      decision ? this.decisions.view(decision) : null,
      this.decisions.heldViews(held),
    ]);
    // The admin sees every member's score once the result exists, like the members themselves (P-40).
    const submitted = st.evaluations.filter((e) => e.status === 'submitted').length;
    const next: ApplicantAction = standing === 'held' ? 'held' : standing === 'council' ? 'close_council' : standing === 'ready' ? 'announce' : 'none';
    const snap = (app.profileSnapshot ?? {}) as { profile?: unknown; team?: unknown };
    const profile = companyProfileSchema.safeParse(snap.profile);
    return {
      applicationId: app.id,
      program,
      company: { id: app.companyId, name: company?.name ?? '—' },
      submittedAt: app.submittedAt?.toISOString() ?? null,
      standing,
      profile: profile.success ? profile.data : null,
      team: Array.isArray(snap.team) ? (snap.team as { fullName: string; title: string | null; role: MemberRole }[]) : [],
      application: view,
      stages,
      evaluations: evaluations.map((e) => ({ id: e.id, stage: e.stage as AdmissionStageKind, label: e.label, evaluator: e.evaluator, score: e.score, passScore: e.passScore, passed: e.passed, scale: e.scale, comment: e.comment, submittedAt: e.submittedAt })),
      held: heldStage ? { stage: heldStage.kind, label: heldStage.label, score: heldStage.evaluation?.score ?? null, passScore: heldStage.evaluation?.passScore ?? null, scale: heldStage.evaluation?.scale ?? null } : null,
      heldDecisions: heldViews,
      council: { open: st.open && !st.result, members, submitted, thresholds: st.thresholds, result, comments },
      decision: decisionView,
      next,
      pendingOutcome: decision ? decision.outcome : (st.result?.outcome ?? null),
      canManage,
    };
  }

  async file(programId: string, applicationId: string, fileId: string) {
    const app = await this.application(programId, applicationId);
    return this.evaluations.openApplicationFile(app, fileId).catch(() => this.decisions.openConditionFile(app.id, fileId));
  }

  private async manager(actor: Actor): Promise<void> {
    if (!(await this.access.can(actor.id, 'programs.manage'))) throw new ForbiddenException('تصمیم‌های پذیرش با مجوز «مدیریت برنامه‌ها» است.');
  }

  /** Moves the enrollment after an announced outcome and records it in the lifecycle history. */
  private async moveEnrollment(tx: Prisma.TransactionClient, app: Application, outcome: CouncilOutcome, actorId: string, at: Date): Promise<void> {
    if (!app.enrollmentId) throw new BadRequestException('عضویت این شرکت در برنامه پیدا نشد.');
    const e = await tx.enrollment.findUnique({ where: { id: app.enrollmentId } });
    if (!e || e.level !== 'applicant' || e.subStatus !== 'active') throw new BadRequestException('شرکت دیگر متقاضی فعال این برنامه نیست.');
    const to = LEVEL_AFTER[outcome];
    await tx.enrollment.update({ where: { id: e.id }, data: { level: to.level, subStatus: to.subStatus } });
    await tx.lifecycleHistory.create({ data: { enrollmentId: e.id, fromState: `${e.level}:${e.subStatus}`, toState: `${to.level}:${to.subStatus}`, actorId, reason: `admission.${outcome}`, at } });
  }

  /** The admin's call on an application held below a stage's cut-off: continue, or reject and announce it. */
  async held(actor: Actor, programId: string, applicationId: string, input: HeldDecisionInput): Promise<AdminApplicantDetail> {
    await this.manager(actor);
    const app = await this.application(programId, applicationId);
    const stage = (await this.evaluations.positions([app])).get(app.id)?.stages.find((s) => s.state === 'held');
    if (!stage || (await this.decisions.decisionOf(app.id))) throw new BadRequestException('این متقاضی منتظر تصمیم نیست.');
    const at = new Date();
    await this.prisma.client.$transaction(async (tx) => {
      await this.decisions.recordHeld(tx, app, { stage: stage.kind, action: input.action, note: input.note, actorId: actor.id });
      if (input.action === 'reject') {
        await this.decisions.announce(tx, app, { outcome: 'rejected', basis: 'held_stage', stage: stage.kind, score: null, message: input.message!, conditions: [], actorId: actor.id });
        await this.moveEnrollment(tx, app, 'rejected', actor.id, at);
      }
    });
    await this.audit.record({ actorId: actor.id, action: input.action === 'reject' ? 'admission.announced' : 'admission.held_advanced', entityType: 'application', entityId: app.id, ip: actor.ip, data: { stage: stage.kind, action: input.action, ...(input.action === 'reject' ? { outcome: 'rejected' } : {}) } });
    if (input.action === 'reject') await this.announced(actor, app);
    else await this.evaluations.requestCurrentStage(actor.id, app);
    return this.detail(actor.id, programId, applicationId);
  }

  /** Closes the council with the evaluations submitted so far (an absent member, P-41). */
  async closeCouncil(actor: Actor, programId: string, applicationId: string, note: string): Promise<AdminApplicantDetail> {
    await this.manager(actor);
    const app = await this.application(programId, applicationId);
    if (await this.decisions.decisionOf(app.id)) throw new BadRequestException('نتیجه‌ی این متقاضی پیش‌تر اعلام شده است.');
    await this.council.close(actor, app, note);
    return this.detail(actor.id, programId, applicationId);
  }

  /** Tells the company a result is out; the outcome itself is read in the workspace, never in the notification. */
  private async announced(actor: Actor, app: { id: string; programId: string; companyId: string }) {
    const title = (await this.programs.titles([app.programId])).get(app.programId) ?? '';
    await this.events.publish({ type: 'admission.announced', actorId: actor.id, audience: { companyIds: [app.companyId] }, ref: { kind: 'application', id: app.id, companyId: app.companyId }, subject: title });
  }

  /** Announces the council's outcome to the company and moves its enrollment (P-41). */
  async announce(actor: Actor, programId: string, applicationId: string, input: AnnounceInput): Promise<AdminApplicantDetail> {
    await this.manager(actor);
    const app = await this.application(programId, applicationId);
    const st = await this.council.state(app);
    if (!st.result) throw new BadRequestException('نتیجه‌ی شورا هنوز حساب نشده است.');
    if (st.result.outcome && input.outcome && input.outcome !== st.result.outcome) {
      throw new BadRequestException('نتیجه را میانگین امتیاز شورا تعیین می‌کند و تغییر نمی‌کند.');
    }
    const outcome = st.result.outcome ?? input.outcome;
    if (!outcome) throw new BadRequestException({ message: 'آستانه‌های شورا تعیین نشده بود؛ نتیجه را انتخاب کنید.', fields: { outcome: 'نتیجه را انتخاب کنید.' } });
    if (outcome === 'conditional' && !input.conditions.length) throw new BadRequestException({ message: 'برای پذیرش مشروط دست‌کم یک شرط لازم است.', fields: { conditions: 'دست‌کم یک شرط بنویسید.' } });
    const at = new Date();
    await this.prisma.client.$transaction(async (tx) => {
      await this.decisions.announce(tx, app, { outcome, basis: 'council', stage: null, score: Number(st.result!.score), message: input.message, conditions: input.conditions, actorId: actor.id });
      await this.moveEnrollment(tx, app, outcome, actor.id, at);
    });
    await this.audit.record({
      actorId: actor.id,
      action: 'admission.announced',
      entityType: 'application',
      entityId: app.id,
      ip: actor.ip,
      data: { outcome, score: Number(st.result.score), conditions: outcome === 'conditional' ? input.conditions.length : 0, chosenByAdmin: !st.result.outcome },
    });
    await this.announced(actor, app);
    return this.detail(actor.id, programId, applicationId);
  }
}

type AdmissionStageKind = keyof typeof ADMISSION_STAGE_LABELS;
