import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  averageAnswers,
  councilOutcome,
  EVALUATION_COMMENT_LABELS,
  evaluationProblems,
  keepEvaluationAnswers,
  scoreFields,
  weightedScore,
  type Answers,
  type CouncilMemberProgress,
  type CouncilMemberState,
  type CouncilOutcome,
  type CouncilResultView,
  type FormDefinition,
} from '@radar/contracts';
import { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { FormsService } from '../forms/forms.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { EvaluationsService } from './evaluations.service.js';

type Actor = { id: string; ip: string | null };
type ApplicationRow = Prisma.ApplicationGetPayload<object>;
type CouncilRow = Prisma.CouncilEvaluationGetPayload<object>;
type ResultRow = Prisma.CouncilResultGetPayload<object>;

const STALE = { message: 'این ارزیابی در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.', code: 'stale' };
const num = (d: Prisma.Decimal | null | undefined): number | null => (d === null || d === undefined ? null : Number(d));

/** Where the council stage of one application stands. */
export interface CouncilState {
  /** The council stage is current: every earlier stage is done. */
  open: boolean;
  formVersionId: string | null;
  thresholds: { accept: number | null; conditional: number | null };
  /** Council members of the program now (staff role council). */
  memberIds: string[];
  evaluations: CouncilRow[];
  result: ResultRow | null;
  /** When the previous stage finished (the applicant reached the council). */
  reachedAt: Date | null;
}

/**
 * Public service of the admission module for the Strategic Council's independent evaluations and the automatic
 * result (Council spec §3.2, P-40). Callers decide who may see an application; this service enforces that only
 * council members of the program evaluate, only on the council stage, each on their own evaluation, and that the
 * result is computed once every member has submitted: per-criterion averages, weighted score, thresholds.
 */
@Injectable()
export class CouncilService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly programs: ProgramsService,
    private readonly forms: FormsService,
    private readonly users: UserDirectoryService,
    private readonly evaluations: EvaluationsService,
    private readonly audit: AuditService,
  ) {}

  private async memberIds(programIds: string[]): Promise<Map<string, string[]>> {
    const out = new Map<string, string[]>();
    for (const id of [...new Set(programIds)]) {
      const p = await this.programs.adminSummary(id);
      out.set(id, [...new Set((p?.staff ?? []).filter((s) => s.role === 'council').map((s) => s.userId))]);
    }
    return out;
  }

  /** Council state of several applications at once (lists). */
  async states(apps: ApplicationRow[]): Promise<Map<string, CouncilState>> {
    if (!apps.length) return new Map();
    const ids = apps.map((a) => a.id);
    const [positions, configs, members, evals, results, staffEvals] = await Promise.all([
      this.evaluations.positions(apps),
      this.evaluations.stageConfigs(apps.map((a) => a.programId)),
      this.memberIds(apps.map((a) => a.programId)),
      this.prisma.client.councilEvaluation.findMany({ where: { applicationId: { in: ids } }, orderBy: { createdAt: 'asc' } }),
      this.prisma.client.councilResult.findMany({ where: { applicationId: { in: ids } } }),
      this.prisma.client.evaluation.findMany({ where: { applicationId: { in: ids }, status: 'submitted' }, select: { applicationId: true, submittedAt: true } }),
    ]);
    const out = new Map<string, CouncilState>();
    for (const a of apps) {
      const council = positions.get(a.id)?.stages.find((s) => s.kind === 'council');
      const cfg = configs.get(a.programId)?.find((s) => s.kind === 'council');
      const last = staffEvals.filter((e) => e.applicationId === a.id && e.submittedAt).map((e) => e.submittedAt!.getTime());
      out.set(a.id, {
        open: council?.state === 'current',
        formVersionId: cfg?.formVersionId ?? null,
        thresholds: { accept: cfg?.acceptScore ?? null, conditional: cfg?.conditionalScore ?? null },
        memberIds: members.get(a.programId) ?? [],
        evaluations: evals.filter((e) => e.applicationId === a.id),
        result: results.find((r) => r.applicationId === a.id) ?? null,
        reachedAt: last.length ? new Date(Math.max(...last)) : a.submittedAt,
      });
    }
    return out;
  }

  async state(app: ApplicationRow): Promise<CouncilState> {
    return (await this.states([app])).get(app.id)!;
  }

  static memberState(st: CouncilState, userId: string): CouncilMemberState {
    const e = st.evaluations.find((x) => x.memberId === userId);
    return e ? (e.status === 'submitted' ? 'submitted' : 'draft') : 'not_started';
  }

  /** Members' progress; others' scores only once the result exists (independence, P-40). */
  async members(st: CouncilState, viewerId: string): Promise<CouncilMemberProgress[]> {
    const ids = [...new Set([...st.memberIds, ...st.evaluations.filter((e) => e.status === 'submitted').map((e) => e.memberId)])];
    const names = await this.users.basics(ids);
    return ids
      .map((id) => {
        const e = st.evaluations.find((x) => x.memberId === id);
        return {
          member: { id, fullName: names.get(id)?.fullName ?? '—' },
          state: CouncilService.memberState(st, id),
          submittedAt: e?.submittedAt?.toISOString() ?? null,
          score: st.result && e?.status === 'submitted' ? num(e.score) : null,
          you: id === viewerId,
        };
      })
      .sort((a, b) => Number(b.you) - Number(a.you));
  }

  async resultView(r: ResultRow): Promise<CouncilResultView> {
    const form = await this.forms.version(r.formVersionId);
    const averages = (r.averages ?? {}) as Record<string, number>;
    return {
      score: Number(r.score),
      scale: form?.definition.scoring ?? null,
      outcome: r.outcome as CouncilOutcome | null,
      acceptScore: num(r.acceptScore),
      conditionalScore: num(r.conditionalScore),
      memberCount: r.memberCount,
      computedAt: r.computedAt.toISOString(),
      criteria: form ? scoreFields(form.definition).map((f) => ({ id: f.id, label: f.label, weight: f.weight ?? 1, average: averages[f.id] ?? null })) : [],
    };
  }

  // ── member evaluations ──────────────────────────────────────────────────────

  async start(actor: Actor, app: ApplicationRow): Promise<string> {
    const st = await this.state(app);
    if (!st.memberIds.includes(actor.id)) throw new ForbiddenException('فقط اعضای شورای این برنامه ارزیابی می‌کنند.');
    const existing = st.evaluations.find((e) => e.memberId === actor.id);
    if (existing) return existing.id;
    if (!st.open || st.result) throw new BadRequestException('این متقاضی هنوز به مرحله‌ی شورا نرسیده است یا نتیجه‌اش حساب شده است.');
    if (!st.formVersionId) throw new BadRequestException('مدیر هنوز فرم ارزیابی شورا را تعیین نکرده است.');
    try {
      const e = await this.prisma.client.councilEvaluation.create({
        data: { applicationId: app.id, programId: app.programId, companyId: app.companyId, formVersionId: st.formVersionId, memberId: actor.id, answers: {} },
      });
      await this.audit.record({ actorId: actor.id, action: 'council.evaluation_started', entityType: 'application', entityId: app.id, ip: actor.ip, data: { evaluationId: e.id } });
      return e.id;
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') return (await this.prisma.client.councilEvaluation.findUniqueOrThrow({ where: { applicationId_memberId: { applicationId: app.id, memberId: actor.id } } })).id;
      throw err;
    }
  }

  async find(id: string): Promise<{ evaluation: CouncilRow; application: ApplicationRow }> {
    const e = await this.prisma.client.councilEvaluation.findUnique({ where: { id }, include: { application: true } });
    if (!e) throw new NotFoundException('این ارزیابی پیدا نشد.');
    const { application, ...evaluation } = e;
    return { evaluation, application };
  }

  async form(versionId: string): Promise<{ name: string; number: number; definition: FormDefinition } | null> {
    const v = await this.forms.version(versionId);
    return v ? { name: v.name, number: v.number, definition: v.definition } : null;
  }

  private async ownDraft(actorId: string, id: string): Promise<{ e: CouncilRow; definition: FormDefinition }> {
    const { evaluation: e } = await this.find(id);
    if (e.memberId !== actorId) throw new NotFoundException('این ارزیابی پیدا نشد.');
    if (e.status !== 'draft') throw new ConflictException({ message: 'این ارزیابی ثبت شده است و دیگر تغییر نمی‌کند.', code: 'submitted' });
    const form = await this.forms.version(e.formVersionId);
    if (!form) throw new NotFoundException('فرم این ارزیابی پیدا نشد.');
    return { e, definition: form.definition };
  }

  /** Once the result exists (every member submitted, or the admin closed the council), drafts are frozen. */
  private async open(applicationId: string): Promise<void> {
    if (await this.prisma.client.councilResult.findUnique({ where: { applicationId }, select: { id: true } })) {
      throw new ConflictException({ message: 'نتیجه‌ی شورا برای این متقاضی حساب شده است و ارزیابی دیگری پذیرفته نمی‌شود.', code: 'decided' });
    }
  }

  async save(actor: Actor, id: string, input: { answers: Answers; comment: string; expectedUpdatedAt: string }): Promise<CouncilRow> {
    const { e, definition } = await this.ownDraft(actor.id, id);
    await this.open(e.applicationId);
    const { count } = await this.prisma.client.councilEvaluation.updateMany({
      where: { id: e.id, status: 'draft', updatedAt: new Date(input.expectedUpdatedAt) },
      data: { answers: keepEvaluationAnswers(definition, input.answers), comment: input.comment },
    });
    if (!count) throw new ConflictException(STALE);
    return this.prisma.client.councilEvaluation.findUniqueOrThrow({ where: { id: e.id } });
  }

  /** Freezes the member's evaluation; the result follows when every member has submitted. */
  async submit(actor: Actor, id: string, expectedUpdatedAt: string): Promise<void> {
    const { e, definition } = await this.ownDraft(actor.id, id);
    await this.open(e.applicationId);
    const answers = (e.answers ?? {}) as Answers;
    const problems = evaluationProblems('council', definition, answers, e.comment);
    if (Object.keys(problems.fields).length || problems.comment) {
      throw new BadRequestException({ message: 'ارزیابی کامل نیست: همه‌ی پرسش‌های لازم و امتیاز معیارها و جمع‌بندی را پر کنید.', fields: { ...problems.fields, ...(problems.comment ? { comment: problems.comment } : {}) } });
    }
    const score = weightedScore(definition, answers).score;
    const { count } = await this.prisma.client.councilEvaluation.updateMany({
      where: { id: e.id, status: 'draft', updatedAt: new Date(expectedUpdatedAt) },
      data: { status: 'submitted', score, submittedAt: new Date() },
    });
    if (!count) throw new ConflictException(STALE);
    await this.audit.record({ actorId: actor.id, action: 'council.evaluation_submitted', entityType: 'application', entityId: e.applicationId, ip: actor.ip, data: { evaluationId: e.id, score } });
    const { application } = await this.find(e.id);
    await this.settle(actor, application);
  }

  async discard(actor: Actor, id: string, expectedUpdatedAt: string): Promise<void> {
    const { e } = await this.ownDraft(actor.id, id);
    const { count } = await this.prisma.client.councilEvaluation.deleteMany({ where: { id: e.id, status: 'draft', updatedAt: new Date(expectedUpdatedAt) } });
    if (!count) throw new ConflictException(STALE);
    await this.audit.record({ actorId: actor.id, action: 'council.evaluation_discarded', entityType: 'application', entityId: e.applicationId, ip: actor.ip, data: { evaluationId: e.id } });
  }

  /**
   * Computes the result once every current council member of the program has submitted (at least one):
   * the average of each criterion, the weighted overall score on the averages, and the outcome from the
   * thresholds as they are now (snapshotted). Written once; the unique key keeps a race from writing twice.
   */
  async settle(actor: Actor, app: ApplicationRow, withSubmitted = false): Promise<ResultRow | null> {
    const st = await this.state(app);
    if (st.result) return st.result;
    const submitted = st.evaluations.filter((e) => e.status === 'submitted');
    if (!submitted.length || (!withSubmitted && !st.memberIds.every((id) => submitted.some((e) => e.memberId === id)))) return null;
    const versionId = submitted[0]!.formVersionId;
    const form = await this.forms.version(versionId);
    if (!form) return null;
    const averages = averageAnswers(scoreFields(form.definition).map((f) => f.id), submitted.map((e) => (e.answers ?? {}) as Answers));
    const score = weightedScore(form.definition, averages).score ?? 0;
    const rounded = Math.round(score * 100) / 100;
    const outcome = councilOutcome(rounded, st.thresholds.accept, st.thresholds.conditional);
    try {
      const r = await this.prisma.client.councilResult.create({
        data: {
          applicationId: app.id,
          programId: app.programId,
          companyId: app.companyId,
          formVersionId: versionId,
          memberCount: submitted.length,
          averages,
          score: rounded,
          acceptScore: st.thresholds.accept,
          conditionalScore: st.thresholds.conditional,
          outcome,
        },
      });
      await this.audit.record({ actorId: actor.id, action: 'council.result_computed', entityType: 'application', entityId: app.id, ip: actor.ip, data: { score: rounded, outcome, members: submitted.length, closedByAdmin: withSubmitted } });
      return r;
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') return this.prisma.client.councilResult.findUnique({ where: { applicationId: app.id } });
      throw err;
    }
  }

  /**
   * The admin closes the council with the evaluations submitted so far when a member cannot take part (P-41):
   * at least one submitted, the stage open, no result yet. Unfinished drafts stay as they are and no longer count.
   */
  async close(actor: Actor, app: ApplicationRow, note: string): Promise<void> {
    const st = await this.state(app);
    if (st.result) throw new ConflictException({ message: 'نتیجه‌ی شورا پیش‌تر حساب شده است.', code: 'decided' });
    if (!st.open) throw new BadRequestException('این متقاضی در مرحله‌ی شورا نیست.');
    const submitted = st.evaluations.filter((e) => e.status === 'submitted');
    if (!submitted.length) throw new BadRequestException('هنوز هیچ عضوی ارزیابی را ثبت نکرده است.');
    const missing = st.memberIds.filter((id) => !submitted.some((e) => e.memberId === id));
    await this.audit.record({ actorId: actor.id, action: 'council.closed', entityType: 'application', entityId: app.id, ip: actor.ip, data: { note, missing, submitted: submitted.length } });
    await this.settle(actor, app, true);
  }

  /** Comments of the submitted member evaluations, for the admin once the result exists. */
  async comments(st: CouncilState): Promise<{ member: { id: string; fullName: string }; comment: string }[]> {
    if (!st.result) return [];
    const rows = st.evaluations.filter((e) => e.status === 'submitted');
    const names = await this.users.basics(rows.map((r) => r.memberId));
    return rows.map((r) => ({ member: { id: r.memberId, fullName: names.get(r.memberId)?.fullName ?? '—' }, comment: r.comment }));
  }

  commentLabel() {
    return EVALUATION_COMMENT_LABELS.council;
  }
}
