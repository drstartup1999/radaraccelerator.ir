import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  ADMISSION_STAGE_LABELS,
  type AdmissionStageKind,
  type CompanyDecision,
  type ConditionInput,
  type ConditionReviewInput,
  type ConditionSubmitInput,
  type ConditionView,
  type FileKind,
  type FileMeta,
  type StaffConditionView,
  type CouncilOutcome,
  type DecisionView,
  type HeldDecisionView,
  type HeldStageAction,
} from '@radar/contracts';
import { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { FilesService } from '../files/files.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';

type Tx = Prisma.TransactionClient;
type DecisionRow = Prisma.AdmissionDecisionGetPayload<{ include: { conditions: true } }>;
type HeldRow = Prisma.HeldStageDecisionGetPayload<object>;
type ApplicationRow = Prisma.ApplicationGetPayload<object>;

const ALREADY = { message: 'نتیجه‌ی این متقاضی پیش‌تر اعلام شده است.', code: 'announced' };

/**
 * Public service of the admission module for the admin's decisions on applications (P-41): held stages (continue or
 * reject), the announced outcome and the conditions of a conditional admission. Writes take the caller's transaction
 * so the enrollment (companies module) changes level in the same commit.
 */
@Injectable()
export class DecisionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UserDirectoryService,
    private readonly files: FilesService,
  ) {}

  static readonly CONDITION_FILE_PURPOSE = 'condition';

  decisionsOf(applicationIds: string[]): Promise<DecisionRow[]> {
    if (!applicationIds.length) return Promise.resolve([]);
    return this.prisma.client.admissionDecision.findMany({ where: { applicationId: { in: applicationIds } }, include: { conditions: { orderBy: { position: 'asc' } } } });
  }

  async decisionOf(applicationId: string): Promise<DecisionRow | null> {
    return (await this.decisionsOf([applicationId]))[0] ?? null;
  }

  heldOf(applicationIds: string[]): Promise<HeldRow[]> {
    if (!applicationIds.length) return Promise.resolve([]);
    return this.prisma.client.heldStageDecision.findMany({ where: { applicationId: { in: applicationIds } }, orderBy: { decidedAt: 'asc' } });
  }

  /** The admin's call on a held stage. One per stage; a rejection is announced by the caller in the same transaction. */
  async recordHeld(tx: Tx, app: ApplicationRow, input: { stage: AdmissionStageKind; action: HeldStageAction; note: string; actorId: string }): Promise<void> {
    try {
      await tx.heldStageDecision.create({ data: { applicationId: app.id, programId: app.programId, stage: input.stage, action: input.action, note: input.note, decidedById: input.actorId } });
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') throw new ConflictException({ message: 'برای این مرحله پیش‌تر تصمیم گرفته شده است.', code: 'decided' });
      throw err;
    }
  }

  /** Writes the announced decision (once) with its conditions. */
  async announce(
    tx: Tx,
    app: ApplicationRow,
    input: { outcome: CouncilOutcome; basis: 'council' | 'held_stage'; stage: AdmissionStageKind | null; score: number | null; message: string; conditions: ConditionInput[]; actorId: string },
  ): Promise<string> {
    try {
      const d = await tx.admissionDecision.create({
        data: {
          applicationId: app.id,
          programId: app.programId,
          companyId: app.companyId,
          outcome: input.outcome,
          basis: input.basis,
          stage: input.stage,
          score: input.score,
          message: input.message,
          announcedById: input.actorId,
          conditions: input.outcome === 'conditional' ? { create: input.conditions.map((c, i) => ({ position: i, title: c.title, description: c.description, evidence: c.evidence || null })) } : undefined,
        },
      });
      return d.id;
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') throw new ConflictException(ALREADY);
      throw err;
    }
  }

  /** Condition views with their files and people, for the company (no review note) or staff. */
  private async conditionViews(d: DecisionRow): Promise<StaffConditionView[]> {
    const fileIds = d.conditions.flatMap((c) => (Array.isArray(c.fileIds) ? (c.fileIds as string[]) : []));
    const [metas, names] = await Promise.all([
      this.files.owned({ type: 'company', id: d.companyId }, fileIds),
      this.users.basics(d.conditions.flatMap((c) => [c.submittedById, c.reviewedById].filter((x): x is string => !!x))),
    ]);
    const ref = (id: string | null) => (id && names.get(id) ? { id, fullName: names.get(id)!.fullName } : null);
    return d.conditions.map((c) => ({
      id: c.id,
      title: c.title,
      description: c.description,
      evidence: c.evidence,
      status: c.status,
      response: c.response,
      files: ((c.fileIds as string[]) ?? []).map((id) => metas.get(id)).filter((m): m is FileMeta => !!m),
      submittedAt: c.submittedAt?.toISOString() ?? null,
      submittedBy: ref(c.submittedById),
      feedback: c.feedback,
      reviewedAt: c.reviewedAt?.toISOString() ?? null,
      reviewNote: c.reviewNote,
      reviewedBy: ref(c.reviewedById),
    }));
  }

  async view(d: DecisionRow): Promise<DecisionView> {
    const [names, conditions] = await Promise.all([this.users.basics([d.announcedById]), this.conditionViews(d)]);
    return {
      outcome: d.outcome,
      basis: d.basis,
      stage: d.stage ? { kind: d.stage, label: ADMISSION_STAGE_LABELS[d.stage].label } : null,
      score: d.score === null ? null : Number(d.score),
      message: d.message,
      announcedAt: d.announcedAt.toISOString(),
      announcedBy: names.get(d.announcedById) ? { id: d.announcedById, fullName: names.get(d.announcedById)!.fullName } : null,
      conditions,
      conditionsMetAt: d.conditionsMetAt?.toISOString() ?? null,
    };
  }

  async heldViews(rows: HeldRow[]): Promise<HeldDecisionView[]> {
    const names = await this.users.basics(rows.map((r) => r.decidedById));
    return rows.map((r) => ({
      stage: r.stage,
      label: ADMISSION_STAGE_LABELS[r.stage].label,
      action: r.action,
      note: r.note,
      decidedBy: names.get(r.decidedById) ? { id: r.decidedById, fullName: names.get(r.decidedById)!.fullName } : null,
      decidedAt: r.decidedAt.toISOString(),
    }));
  }

  /** The company's view: outcome, message and conditions; no score, basis or review notes. */
  async companyView(d: DecisionRow, programTitle: string): Promise<CompanyDecision> {
    const conditions: ConditionView[] = (await this.conditionViews(d)).map(({ reviewNote: _n, reviewedBy: _r, ...c }) => c);
    return {
      programTitle,
      outcome: d.outcome,
      message: d.message,
      announcedAt: d.announcedAt.toISOString(),
      conditions,
      conditionsMetAt: d.conditionsMetAt?.toISOString() ?? null,
    };
  }

  // ── conditions of a conditional admission ───────────────────────────────────

  private async openCondition(conditionId: string): Promise<DecisionRow['conditions'][number] & { decision: Prisma.AdmissionDecisionGetPayload<object> }> {
    const c = await this.prisma.client.admissionCondition.findUnique({ where: { id: conditionId }, include: { decision: true } });
    if (!c) throw new NotFoundException('این شرط پیدا نشد.');
    return c;
  }

  /** Stores a file the company attaches to a condition (linked when the condition is submitted). */
  async storeConditionFile(companyId: string, conditionId: string, input: { name: string; body: Buffer; actorId: string; kinds: readonly FileKind[]; maxMb: number }): Promise<FileMeta> {
    const c = await this.openCondition(conditionId);
    if (c.decision.companyId !== companyId) throw new NotFoundException('این شرط پیدا نشد.');
    if (c.status === 'submitted' || c.status === 'met') throw new ConflictException({ message: 'این شرط ارسال شده است و تا بررسی کوچ تغییر نمی‌کند.', code: 'submitted' });
    return this.files.store({ owner: { type: 'company', id: companyId }, purpose: DecisionsService.CONDITION_FILE_PURPOSE, name: input.name, body: input.body, kinds: input.kinds, maxMb: input.maxMb, actorId: input.actorId });
  }

  /** The company sends its evidence for one condition; it waits for a coach's review. */
  async submitCondition(companyId: string, conditionId: string, input: ConditionSubmitInput & { actorId: string }): Promise<{ applicationId: string }> {
    const c = await this.openCondition(conditionId);
    if (c.decision.companyId !== companyId) throw new NotFoundException('این شرط پیدا نشد.');
    if (c.status !== 'pending' && c.status !== 'needs_changes') throw new ConflictException({ message: 'این شرط ارسال شده است و تا بررسی کوچ تغییر نمی‌کند.', code: 'submitted' });
    const owned = await this.files.owned({ type: 'company', id: companyId }, input.fileIds);
    if (owned.size !== new Set(input.fileIds).size) throw new BadRequestException({ message: 'یکی از فایل‌ها پیدا نشد؛ دوباره بارگذاری کنید.', fields: { files: 'فایل پیدا نشد.' } });
    await this.prisma.client.$transaction(async (tx) => {
      const { count } = await tx.admissionCondition.updateMany({
        where: { id: c.id, status: { in: ['pending', 'needs_changes'] } },
        data: { status: 'submitted', response: input.response, fileIds: input.fileIds, submittedById: input.actorId, submittedAt: new Date() },
      });
      if (!count) throw new ConflictException({ message: 'این شرط در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.', code: 'stale' });
      await this.files.link(tx, { type: 'company', id: companyId }, input.fileIds, { type: 'admission_condition', id: c.id });
    });
    return { applicationId: c.decision.applicationId };
  }

  /**
   * A coach's verdict on a submitted condition. Returns whether every condition of the decision is now met; the
   * caller (companies module) then moves the enrollment in the same transaction and calls markMet.
   */
  async reviewCondition(tx: Tx, applicationId: string, conditionId: string, input: ConditionReviewInput & { actorId: string }): Promise<{ decisionId: string; allMet: boolean }> {
    const c = await tx.admissionCondition.findUnique({ where: { id: conditionId }, include: { decision: { include: { conditions: true } } } });
    if (!c || c.decision.applicationId !== applicationId) throw new NotFoundException('این شرط پیدا نشد.');
    if (c.status !== 'submitted') throw new ConflictException({ message: 'این شرط منتظر بررسی نیست.', code: 'not_submitted' });
    const { count } = await tx.admissionCondition.updateMany({
      where: { id: c.id, status: 'submitted' },
      data: { status: input.verdict, feedback: input.verdict === 'needs_changes' ? input.feedback : input.feedback || null, reviewNote: input.note || null, reviewedById: input.actorId, reviewedAt: new Date() },
    });
    if (!count) throw new ConflictException({ message: 'این شرط در این فاصله بررسی شده است.', code: 'stale' });
    const allMet = input.verdict === 'met' && c.decision.conditions.every((x) => x.id === c.id || x.status === 'met');
    return { decisionId: c.decisionId, allMet };
  }

  /** A file the company sent for a condition of this application (staff downloads; the caller checks who). */
  async openConditionFile(applicationId: string, fileId: string) {
    const d = await this.decisionOf(applicationId);
    if (!d || !d.conditions.some((c) => ((c.fileIds as string[]) ?? []).includes(fileId))) throw new NotFoundException('فایل پیدا نشد.');
    return this.files.open({ type: 'company', id: d.companyId }, fileId);
  }

  async markMet(tx: Tx, decisionId: string): Promise<void> {
    await tx.admissionDecision.update({ where: { id: decisionId }, data: { conditionsMetAt: new Date() } });
  }
}
