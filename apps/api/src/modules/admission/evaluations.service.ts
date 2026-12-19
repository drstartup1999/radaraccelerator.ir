import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  ADMISSION_STAGE_KINDS,
  ADMISSION_STAGE_LABELS,
  applicantForm,
  answerFileIds,
  defaultStages,
  EVALUATION_COMMENT_LABELS,
  evaluationProblems,
  evaluationScore,
  isEvaluatedStage,
  keepEvaluationAnswers,
  stageScored,
  stageStates,
  type AdmissionStageKind,
  type Answers,
  type EvaluatedStage,
  type EvaluationDetail,
  type EvaluationSummary,
  type FileMeta,
  type FormDefinition,
  type InfoRequest,
  type StageEvaluatorRole,
  type StageProgress,
  type StageState,
} from '@radar/contracts';
import { Prisma } from '@radar/db';
import { DomainEvents } from '../../core/events.js';
import { PrismaService } from '../../core/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { FilesService } from '../files/files.service.js';
import { FormsService } from '../forms/forms.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { CompaniesService } from '../companies/companies.service.js';

type Actor = { id: string; ip: string | null };
type EvaluationRow = Prisma.EvaluationGetPayload<object>;
type ApplicationRow = Prisma.ApplicationGetPayload<object>;
export type StageConfig = { kind: AdmissionStageKind; evaluatorRole: StageEvaluatorRole | null; formVersionId: string | null; passScore: number | null; acceptScore: number | null; conditionalScore: number | null };

const STALE = { message: 'این ارزیابی در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.', code: 'stale' };
const num = (d: Prisma.Decimal | null) => (d === null ? null : Number(d));

/** Who is looking: their user id and the staff roles they hold on the application's program. */
export type StaffViewer = { userId: string; roles: ReadonlySet<StageEvaluatorRole> };

/**
 * Public service of the admission module for staff evaluations and follow-up requests (Coach spec §3.3, P-38).
 * Callers (the coach workspace now, mentor/evaluator workspaces in 5.3) decide which applications the user may
 * see; this service enforces who may evaluate a stage (the role the admin chose for it, on the stage that is
 * current) and keeps every submitted evaluation frozen.
 */
@Injectable()
export class EvaluationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly forms: FormsService,
    private readonly users: UserDirectoryService,
    private readonly files: FilesService,
    private readonly audit: AuditService,
    private readonly events: DomainEvents,
    private readonly programs: ProgramsService,
    private readonly companies: CompaniesService,
  ) {}

  // ── stage configuration ─────────────────────────────────────────────────────

  /** Enabled stages of each program in admission order, with who performs them (defaults until configured). */
  async stageConfigs(programIds: string[]): Promise<Map<string, StageConfig[]>> {
    const ids = [...new Set(programIds)];
    const rows = ids.length ? await this.prisma.client.admissionStage.findMany({ where: { programId: { in: ids } } }) : [];
    const out = new Map<string, StageConfig[]>();
    for (const id of ids) {
      const mine = rows.filter((r) => r.programId === id);
      const list: StageConfig[] = mine.length
        ? ADMISSION_STAGE_KINDS.flatMap((kind) => {
            const r = mine.find((x) => x.kind === kind);
            const on = r ? r.enabled || kind === 'application' || kind === 'council' : kind === 'application' || kind === 'council';
            return on ? [{ kind, evaluatorRole: (r?.evaluatorRole as StageEvaluatorRole | null) ?? null, formVersionId: r?.formVersionId ?? null, passScore: num(r?.passScore ?? null), acceptScore: num(r?.acceptScore ?? null), conditionalScore: num(r?.conditionalScore ?? null) }] : [];
          })
        : defaultStages()
            .filter((s) => s.enabled)
            .map((s) => ({ kind: s.kind, evaluatorRole: s.evaluatorRole, formVersionId: null, passScore: null, acceptScore: null, conditionalScore: null }));
      out.set(id, list);
    }
    return out;
  }

  private async evaluationsOf(applicationIds: string[]): Promise<EvaluationRow[]> {
    if (!applicationIds.length) return [];
    return this.prisma.client.evaluation.findMany({ where: { applicationId: { in: applicationIds } }, orderBy: { createdAt: 'asc' } });
  }

  /**
   * What moves stages along besides a passing evaluation: a council result (the council stage is done, P-40) and
   * the admin letting a held application continue (`<applicationId>:<stage>`, P-41).
   */
  private async decided(applicationIds: string[]): Promise<Set<string>> {
    if (!applicationIds.length) return new Set();
    const [results, advanced] = await Promise.all([
      this.prisma.client.councilResult.findMany({ where: { applicationId: { in: applicationIds } }, select: { applicationId: true } }),
      this.prisma.client.heldStageDecision.findMany({ where: { applicationId: { in: applicationIds }, action: 'advance' }, select: { applicationId: true, stage: true } }),
    ]);
    return new Set([...results.map((r) => r.applicationId), ...advanced.map((r) => `${r.applicationId}:${r.stage}`)]);
  }

  private async scales(versionIds: string[]): Promise<Map<string, { min: number; max: number }>> {
    const out = new Map<string, { min: number; max: number }>();
    for (const id of [...new Set(versionIds)]) {
      const v = await this.forms.version(id);
      if (v) out.set(id, v.definition.scoring);
    }
    return out;
  }

  private summary(e: EvaluationRow, viewerId: string, names: Map<string, { fullName: string }>, scales: Map<string, { min: number; max: number }>): EvaluationSummary {
    return {
      id: e.id,
      stage: e.stage as EvaluatedStage,
      status: e.status,
      evaluator: names.get(e.evaluatorId) ? { id: e.evaluatorId, fullName: names.get(e.evaluatorId)!.fullName } : null,
      score: num(e.score),
      passScore: num(e.passScore),
      passed: e.passed,
      scale: scales.get(e.formVersionId) ?? null,
      submittedAt: e.submittedAt?.toISOString() ?? null,
      updatedAt: e.updatedAt.toISOString(),
      mine: e.evaluatorId === viewerId,
    };
  }

  /** States of a program's stages for one application, from its submitted evaluations. */
  private states(stages: StageConfig[], app: ApplicationRow, evals: EvaluationRow[], decided: Set<string>): StageState[] {
    return stageStates(
      stages.map((s) => {
        if (s.kind === 'council') return { kind: s.kind, submitted: decided.has(app.id) ? { passed: true } : null };
        const e = evals.find((x) => x.applicationId === app.id && x.stage === s.kind && x.status === 'submitted');
        return { kind: s.kind, submitted: e ? { passed: e.passed === false && decided.has(`${app.id}:${s.kind}`) ? true : e.passed } : null };
      }),
      app.status === 'submitted',
    );
  }

  /** Where each application stands, for lists (no names, no scores). */
  async positions(apps: ApplicationRow[]): Promise<Map<string, { stages: { kind: AdmissionStageKind; state: StageState; evaluatorRole: StageEvaluatorRole | null; formReady: boolean }[]; draft: { evaluatorId: string; stage: AdmissionStageKind } | null }>> {
    const [configs, evals, decided] = await Promise.all([this.stageConfigs(apps.map((a) => a.programId)), this.evaluationsOf(apps.map((a) => a.id)), this.decided(apps.map((a) => a.id))]);
    const out = new Map<string, { stages: { kind: AdmissionStageKind; state: StageState; evaluatorRole: StageEvaluatorRole | null; formReady: boolean }[]; draft: { evaluatorId: string; stage: AdmissionStageKind } | null }>();
    for (const a of apps) {
      const stages = configs.get(a.programId) ?? [];
      const states = this.states(stages, a, evals, decided);
      const draft = evals.find((e) => e.applicationId === a.id && e.status === 'draft');
      out.set(a.id, {
        stages: stages.map((s, i) => ({ kind: s.kind, state: states[i]!, evaluatorRole: s.evaluatorRole, formReady: !!s.formVersionId })),
        draft: draft ? { evaluatorId: draft.evaluatorId, stage: draft.stage } : null,
      });
    }
    return out;
  }

  /**
   * Company view: stage names and where the application is; "held" shows as current and nothing else leaks (P-38).
   * The council result stays internal until the decision is announced (P-41); after that the last stage reached is done.
   */
  async companyStages(app: ApplicationRow): Promise<{ kind: AdmissionStageKind; label: string; state: 'done' | 'current' | 'upcoming' }[]> {
    const [pos, decision] = await Promise.all([this.positions([app]), this.prisma.client.admissionDecision.findUnique({ where: { applicationId: app.id }, select: { id: true } })]);
    return pos.get(app.id)!.stages.map((s) => ({
      kind: s.kind,
      label: ADMISSION_STAGE_LABELS[s.kind].label,
      state: s.state === 'held' || (s.kind === 'council' && s.state === 'done') ? (decision ? 'done' : 'current') : s.state,
    }));
  }

  /** Every stage of one application as staff see it (§3.3 A and C). */
  async progress(app: ApplicationRow, viewer: StaffViewer): Promise<StageProgress[]> {
    const [configs, evals, decided] = await Promise.all([this.stageConfigs([app.programId]), this.evaluationsOf([app.id]), this.decided([app.id])]);
    const stages = configs.get(app.programId) ?? [];
    const states = this.states(stages, app, evals, decided);
    const [names, scales] = await Promise.all([this.users.basics(evals.map((e) => e.evaluatorId)), this.scales(evals.map((e) => e.formVersionId))]);
    return stages.map((s, i) => {
      const e = evals.find((x) => x.stage === s.kind);
      // Someone else's unsubmitted draft is shown as "in progress", without its content.
      const summary = e ? this.summary(e, viewer.userId, names, scales) : null;
      if (summary && e!.status === 'draft' && !summary.mine) summary.score = null;
      return {
        kind: s.kind,
        label: ADMISSION_STAGE_LABELS[s.kind].label,
        state: states[i]!,
        evaluatorRole: s.evaluatorRole,
        yours: !!s.evaluatorRole && viewer.roles.has(s.evaluatorRole) && isEvaluatedStage(s.kind),
        formReady: !!s.formVersionId,
        passScore: s.passScore,
        scored: stageScored(s.kind),
        evaluation: summary,
      };
    });
  }

  // ── evaluation lifecycle ────────────────────────────────────────────────────

  /** Starts (or reopens) the viewer's evaluation of the application's current stage. */
  async start(actor: Actor, app: ApplicationRow, stage: EvaluatedStage, viewer: StaffViewer): Promise<string> {
    const configs = await this.stageConfigs([app.programId]);
    const stages = configs.get(app.programId) ?? [];
    const cfg = stages.find((s) => s.kind === stage);
    if (!cfg) throw new NotFoundException('این مرحله در پذیرش این برنامه نیست.');
    if (!cfg.evaluatorRole || !viewer.roles.has(cfg.evaluatorRole)) throw new ForbiddenException('ارزیابی این مرحله با نقش دیگری است.');
    const existing = await this.prisma.client.evaluation.findUnique({ where: { applicationId_stage: { applicationId: app.id, stage } } });
    if (existing) {
      if (existing.status === 'submitted' || existing.evaluatorId === actor.id) return existing.id;
      throw new ConflictException({ message: 'همکار دیگری ارزیابی این مرحله را شروع کرده است.', code: 'taken' });
    }
    const states = this.states(stages, app, await this.evaluationsOf([app.id]), await this.decided([app.id]));
    if (states[stages.indexOf(cfg)] !== 'current') throw new BadRequestException('این مرحله هنوز نوبتش نرسیده است یا پیش‌تر انجام شده است.');
    if (!cfg.formVersionId) throw new BadRequestException('مدیر هنوز فرم ارزیابی این مرحله را تعیین نکرده است.');
    try {
      const e = await this.prisma.client.evaluation.create({
        data: { applicationId: app.id, programId: app.programId, companyId: app.companyId, stage, formVersionId: cfg.formVersionId, evaluatorId: actor.id, answers: {} },
      });
      await this.audit.record({ actorId: actor.id, action: 'evaluation.started', entityType: 'application', entityId: app.id, ip: actor.ip, data: { evaluationId: e.id, stage } });
      return e.id;
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') throw new ConflictException({ message: 'همکار دیگری ارزیابی این مرحله را شروع کرده است.', code: 'taken' });
      throw err;
    }
  }

  /** An evaluation the caller may see, with the application it belongs to. */
  async find(evaluationId: string): Promise<{ evaluation: EvaluationRow; application: ApplicationRow }> {
    const e = await this.prisma.client.evaluation.findUnique({ where: { id: evaluationId }, include: { application: true } });
    if (!e) throw new NotFoundException('این ارزیابی پیدا نشد.');
    const { application, ...evaluation } = e;
    return { evaluation, application };
  }

  async detail(evaluationId: string, viewer: StaffViewer, ctx: { companyName: string; programTitle: string }): Promise<EvaluationDetail> {
    const { evaluation: e, application: app } = await this.find(evaluationId);
    if (e.status === 'draft' && e.evaluatorId !== viewer.userId) throw new ForbiddenException('این ارزیابی هنوز پیش‌نویس همکار شماست.');
    const [form, appForm, all] = await Promise.all([this.forms.version(e.formVersionId), this.forms.version(app.formVersionId), this.evaluationsOf([app.id])]);
    if (!form) throw new NotFoundException('فرم این ارزیابی پیدا نشد.');
    const earlierRows = all.filter((x) => x.id !== e.id && x.status === 'submitted');
    const [names, scales] = await Promise.all([this.users.basics(all.map((x) => x.evaluatorId)), this.scales(all.map((x) => x.formVersionId))]);
    const appAnswers = (app.answers ?? {}) as Answers;
    const appDefinition = appForm ? applicantForm(appForm.definition) : null;
    const fileIds = appDefinition ? answerFileIds(appDefinition, appAnswers) : [];
    const metas = await this.files.owned({ type: 'company', id: app.companyId }, fileIds);
    const stage = e.stage as EvaluatedStage;
    const base = this.summary(e, viewer.userId, names, scales);
    // A draft shows the stage's cut-off as it is now; a submitted evaluation keeps the one it was judged by.
    if (e.status === 'draft' && stageScored(stage)) base.passScore = (await this.stageConfigs([e.programId])).get(e.programId)?.find((s) => s.kind === stage)?.passScore ?? null;
    return {
      ...base,
      applicationId: app.id,
      company: { id: app.companyId, name: ctx.companyName },
      programTitle: ctx.programTitle,
      stageLabel: ADMISSION_STAGE_LABELS[stage].label,
      form: { name: form.name, version: form.number, definition: form.definition },
      answers: (e.answers ?? {}) as Answers,
      comment: e.comment,
      commentLabel: EVALUATION_COMMENT_LABELS[stage],
      editable: e.status === 'draft' && e.evaluatorId === viewer.userId,
      application: { form: appForm && appDefinition ? { name: appForm.name, version: appForm.number, definition: appDefinition } : null, answers: appAnswers, files: Object.fromEntries(metas) },
      earlier: earlierRows.map((x) => this.summary(x, viewer.userId, names, scales)),
    };
  }

  private async ownDraft(actorId: string, evaluationId: string): Promise<{ e: EvaluationRow; definition: FormDefinition }> {
    const { evaluation: e } = await this.find(evaluationId);
    if (e.evaluatorId !== actorId) throw new ForbiddenException('فقط ارزیاب این مرحله می‌تواند آن را تغییر دهد.');
    if (e.status !== 'draft') throw new ConflictException({ message: 'این ارزیابی ثبت شده است و دیگر تغییر نمی‌کند.', code: 'submitted' });
    const form = await this.forms.version(e.formVersionId);
    if (!form) throw new NotFoundException('فرم این ارزیابی پیدا نشد.');
    return { e, definition: form.definition };
  }

  async save(actor: Actor, evaluationId: string, input: { answers: Answers; comment: string; expectedUpdatedAt: string }): Promise<EvaluationRow> {
    const { e, definition } = await this.ownDraft(actor.id, evaluationId);
    const { count } = await this.prisma.client.evaluation.updateMany({
      where: { id: e.id, status: 'draft', updatedAt: new Date(input.expectedUpdatedAt) },
      data: { answers: keepEvaluationAnswers(definition, input.answers), comment: input.comment },
    });
    if (!count) throw new ConflictException(STALE);
    return this.prisma.client.evaluation.findUniqueOrThrow({ where: { id: e.id } });
  }

  /** Freezes the evaluation with its score and the stage's cut-off as they are now. */
  async submit(actor: Actor, evaluationId: string, expectedUpdatedAt: string): Promise<void> {
    const { e, definition } = await this.ownDraft(actor.id, evaluationId);
    const stage = e.stage as EvaluatedStage;
    const answers = (e.answers ?? {}) as Answers;
    const problems = evaluationProblems(stage, definition, answers, e.comment);
    if (Object.keys(problems.fields).length || problems.comment) {
      throw new BadRequestException({ message: 'ارزیابی کامل نیست: همه‌ی پرسش‌های لازم و امتیاز معیارها و جمع‌بندی را پر کنید.', fields: { ...problems.fields, ...(problems.comment ? { comment: problems.comment } : {}) } });
    }
    const cfg = (await this.stageConfigs([e.programId])).get(e.programId)?.find((s) => s.kind === stage);
    const score = evaluationScore(stage, definition, answers);
    const passScore = stageScored(stage) ? (cfg?.passScore ?? null) : null;
    const passed = score === null ? null : passScore === null ? true : score >= passScore;
    const { count } = await this.prisma.client.evaluation.updateMany({
      where: { id: e.id, status: 'draft', updatedAt: new Date(expectedUpdatedAt) },
      data: { status: 'submitted', score, passScore, passed, submittedAt: new Date() },
    });
    if (!count) throw new ConflictException(STALE);
    await this.audit.record({ actorId: actor.id, action: 'evaluation.submitted', entityType: 'application', entityId: e.applicationId, ip: actor.ip, data: { evaluationId: e.id, stage, score, passScore, passed } });
    const app = await this.prisma.client.application.findUnique({ where: { id: e.applicationId } });
    if (app) await this.requestCurrentStage(actor.id, app);
  }

  /**
   * Tells the staff who evaluate the application's current stage that it is waiting for them (P-71): the program's
   * staff with the stage's role. Called whenever the application may have moved to a new stage.
   */
  async requestCurrentStage(actorId: string, app: ApplicationRow): Promise<void> {
    const stage = (await this.positions([app])).get(app.id)?.stages.find((s) => s.state === 'current');
    if (!stage?.evaluatorRole) return;
    const staff = (await this.programs.staffOf([app.programId])).filter((s) => s.role === stage.evaluatorRole).map((s) => s.userId);
    if (!staff.length) return;
    const name = (await this.companies.names([app.companyId])).get(app.companyId) ?? '';
    await this.events.publish({ type: 'evaluation.requested', actorId, audience: { userIds: staff }, ref: { kind: 'evaluation', id: app.id }, subject: name, data: { stage: stage.kind, role: stage.evaluatorRole } });
  }

  /** Drops the evaluator's own draft so the stage is free again. Submitted evaluations are never deleted. */
  async discard(actor: Actor, evaluationId: string, expectedUpdatedAt: string): Promise<string> {
    const { e } = await this.ownDraft(actor.id, evaluationId);
    const { count } = await this.prisma.client.evaluation.deleteMany({ where: { id: e.id, status: 'draft', updatedAt: new Date(expectedUpdatedAt) } });
    if (!count) throw new ConflictException(STALE);
    await this.audit.record({ actorId: actor.id, action: 'evaluation.discarded', entityType: 'application', entityId: e.applicationId, ip: actor.ip, data: { evaluationId: e.id, stage: e.stage } });
    return e.applicationId;
  }

  /** Every evaluation one staff member started in these programs (draft or submitted), newest first, with its application id. */
  async ofEvaluator(evaluatorId: string, programIds: string[]): Promise<(EvaluationSummary & { applicationId: string })[]> {
    if (!programIds.length) return [];
    const rows = await this.prisma.client.evaluation.findMany({ where: { evaluatorId, programId: { in: programIds } }, orderBy: { updatedAt: 'desc' }, take: 200 });
    const [names, scales] = await Promise.all([this.users.basics([evaluatorId]), this.scales(rows.map((r) => r.formVersionId))]);
    return rows.map((r) => ({ ...this.summary(r, evaluatorId, names, scales), applicationId: r.applicationId }));
  }

  /** The submitted application as staff read it: applicant form, answers and attached files. */
  async applicationView(app: ApplicationRow): Promise<{ form: { name: string; version: number; definition: FormDefinition } | null; answers: Answers; files: Record<string, FileMeta> }> {
    const appForm = await this.forms.version(app.formVersionId);
    const answers = (app.answers ?? {}) as Answers;
    const definition = appForm ? applicantForm(appForm.definition) : null;
    const metas = await this.files.owned({ type: 'company', id: app.companyId }, definition ? answerFileIds(definition, answers) : []);
    return { form: appForm && definition ? { name: appForm.name, version: appForm.number, definition } : null, answers, files: Object.fromEntries(metas) };
  }

  /** A file attached to the submitted application, for staff who may read it (the caller checks who). */
  async openApplicationFile(app: ApplicationRow, fileId: string) {
    const form = await this.forms.version(app.formVersionId);
    const definition = form ? applicantForm(form.definition) : null;
    const ids = definition ? answerFileIds(definition, (app.answers ?? {}) as Answers) : [];
    if (!ids.includes(fileId)) throw new NotFoundException('فایل پیدا نشد.');
    return this.files.open({ type: 'company', id: app.companyId }, fileId);
  }

  /** Submitted staff evaluations of one application with their summaries, for the council's file (Council spec §3.2). */
  async submittedWithComments(app: ApplicationRow, viewerId: string): Promise<(EvaluationSummary & { label: string; comment: string })[]> {
    const rows = (await this.evaluationsOf([app.id])).filter((e) => e.status === 'submitted');
    const [names, scales] = await Promise.all([this.users.basics(rows.map((r) => r.evaluatorId)), this.scales(rows.map((r) => r.formVersionId))]);
    return rows.map((e) => ({ ...this.summary(e, viewerId, names, scales), label: ADMISSION_STAGE_LABELS[e.stage].label, comment: e.comment }));
  }

  /** The viewer's own unsubmitted evaluations in these programs. */
  drafts(evaluatorId: string, programIds: string[]): Promise<EvaluationRow[]> {
    if (!programIds.length) return Promise.resolve([]);
    return this.prisma.client.evaluation.findMany({ where: { evaluatorId, status: 'draft', programId: { in: programIds } }, orderBy: { updatedAt: 'desc' }, take: 20 });
  }

  // ── follow-up requests ──────────────────────────────────────────────────────

  async requests(where: Prisma.InfoRequestWhereInput, titles: Map<string, string>): Promise<InfoRequest[]> {
    const rows = await this.prisma.client.infoRequest.findMany({ where, orderBy: { createdAt: 'desc' }, take: 100 });
    const names = await this.users.basics(rows.flatMap((r) => [r.requestedById, ...(r.repliedById ? [r.repliedById] : [])]));
    const ref = (id: string | null) => (id && names.get(id) ? { id, fullName: names.get(id)!.fullName } : null);
    return rows.map((r) => ({
      id: r.id,
      programTitle: titles.get(r.programId) ?? '—',
      body: r.body,
      status: r.status,
      requestedBy: ref(r.requestedById),
      createdAt: r.createdAt.toISOString(),
      reply: r.replyBody && r.repliedAt ? { body: r.replyBody, by: ref(r.repliedById), at: r.repliedAt.toISOString() } : null,
      closedAt: r.closedAt?.toISOString() ?? null,
    }));
  }

  openRequestCounts(applicationIds: string[]): Promise<Map<string, number>> {
    if (!applicationIds.length) return Promise.resolve(new Map());
    return this.prisma.client.infoRequest
      .groupBy({ by: ['applicationId'], where: { applicationId: { in: applicationIds }, status: 'open' }, _count: { _all: true } })
      .then((rows) => new Map(rows.map((r) => [r.applicationId, r._count._all])));
  }

  async createRequest(actor: Actor, app: ApplicationRow, body: string): Promise<void> {
    const r = await this.prisma.client.infoRequest.create({ data: { applicationId: app.id, programId: app.programId, companyId: app.companyId, body, requestedById: actor.id } });
    await this.audit.record({ actorId: actor.id, action: 'info_request.created', entityType: 'application', entityId: app.id, ip: actor.ip, data: { requestId: r.id } });
    const title = (await this.programs.titles([app.programId])).get(app.programId) ?? '';
    await this.events.publish({ type: 'info_request.created', actorId: actor.id, audience: { companyIds: [app.companyId] }, ref: { kind: 'application', id: app.id, companyId: app.companyId }, subject: title });
  }

  /** Staff mark a request complete; the company's reply (if any) stays as written. */
  async closeRequest(actor: Actor, applicationId: string, requestId: string): Promise<void> {
    const { count } = await this.prisma.client.infoRequest.updateMany({ where: { id: requestId, applicationId, status: { in: ['open', 'answered'] } }, data: { status: 'closed', closedById: actor.id, closedAt: new Date() } });
    if (!count) throw new NotFoundException('این درخواست پیدا نشد یا پیش‌تر بسته شده است.');
    await this.audit.record({ actorId: actor.id, action: 'info_request.closed', entityType: 'application', entityId: applicationId, ip: actor.ip, data: { requestId } });
  }

  /** The company answers an open request once; staff then close it or send a new one. */
  async replyRequest(actor: Actor, companyId: string, requestId: string, body: string): Promise<void> {
    const { count } = await this.prisma.client.infoRequest.updateMany({ where: { id: requestId, companyId, status: 'open' }, data: { status: 'answered', replyBody: body, repliedById: actor.id, repliedAt: new Date() } });
    if (!count) throw new NotFoundException('این درخواست پیدا نشد یا پیش‌تر پاسخ داده شده است.');
    await this.audit.record({ actorId: actor.id, action: 'info_request.replied', entityType: 'company', entityId: companyId, ip: actor.ip, data: { requestId } });
  }
}
