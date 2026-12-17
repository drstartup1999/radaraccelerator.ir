import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  ADMISSION_STAGE_KINDS,
  ADMISSION_STAGE_LABELS,
  admissionMissing,
  defaultStages,
  thresholdProblems,
  type AdmissionSetupInput,
  type AdmissionSetupView,
  type AdmissionStageInput,
  type AdmissionStageKind,
  type StageEvaluatorRole,
} from '@radar/contracts';
import { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { AccessService } from '../access/access.service.js';
import { AuditService } from '../audit/audit.service.js';
import { FormsService } from '../forms/forms.service.js';
import { ProgramsService } from '../programs/programs.module.js';

type Actor = { id: string; ip: string | null };
const STALE = 'مراحل پذیرش این برنامه در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.';
const num = (d: Prisma.Decimal | null) => (d === null ? null : Number(d));
const order = (k: AdmissionStageKind) => ADMISSION_STAGE_KINDS.indexOf(k);

/**
 * Admission stages of a program (Admin spec §4.3 B). The admin decides which stages the program uses,
 * which published form each stage uses, who performs it and the thresholds; the evaluation itself is
 * done by the designated roles in their workspaces (phase 5). Reads need programs.view (nav guard),
 * writes programs.manage.
 */
@Injectable()
export class AdmissionAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly programs: ProgramsService,
    private readonly forms: FormsService,
    private readonly audit: AuditService,
  ) {}

  private async stored(programId: string) {
    const rows = await this.prisma.client.admissionStage.findMany({ where: { programId } });
    const version = rows.reduce((m, r) => (r.updatedAt.toISOString() > m ? r.updatedAt.toISOString() : m), '');
    const byKind = new Map(rows.map((r) => [r.kind as AdmissionStageKind, r]));
    const stages: AdmissionStageInput[] = rows.length
      ? ADMISSION_STAGE_KINDS.map((kind) => {
          const r = byKind.get(kind);
          const d = defaultStages()[order(kind)]!;
          return r
            ? { kind, enabled: r.enabled, formVersionId: r.formVersionId, evaluatorRole: (r.evaluatorRole as StageEvaluatorRole | null) ?? null, passScore: num(r.passScore), acceptScore: num(r.acceptScore), conditionalScore: num(r.conditionalScore) }
            : d;
        })
      : defaultStages();
    return { stages, version };
  }

  async view(actorId: string, programId: string): Promise<AdmissionSetupView> {
    const program = await this.programs.adminSummary(programId);
    if (!program) throw new NotFoundException('این برنامه پیدا نشد.');
    const [{ stages, version }, choices, canManage] = await Promise.all([this.stored(programId), this.forms.choices(), this.access.can(actorId, 'programs.manage')]);
    const refs = await this.forms.refs(stages.flatMap((s) => (s.formVersionId ? [s.formVersionId] : [])));
    const staffCount = (role: StageEvaluatorRole | null) => (role ? program.staff.filter((s) => s.role === role).length : null);
    return {
      programId,
      programTitle: program.title,
      editable: canManage && program.status !== 'archived',
      version,
      stages: stages.map((s) => ({ ...s, form: s.formVersionId ? (refs.get(s.formVersionId) ?? null) : null, staffCount: staffCount(s.evaluatorRole) })),
      choices,
      missing: admissionMissing(stages, refs),
    };
  }

  async save(actor: Actor, programId: string, input: AdmissionSetupInput): Promise<AdmissionSetupView> {
    await this.access.require(actor.id, 'programs.manage');
    const program = await this.programs.adminSummary(programId);
    if (!program) throw new NotFoundException('این برنامه پیدا نشد.');
    if (program.status === 'archived') throw new BadRequestException('برنامه‌ی بایگانی‌شده فقط‌خواندنی است. برای ویرایش، اول آن را از بایگانی خارج کنید.');
    const stages = [...input.stages].sort((a, b) => order(a.kind) - order(b.kind));
    // Disabled stages keep their settings, so turning a stage back on restores it.
    const refs = await this.forms.refs(stages.flatMap((s) => (s.formVersionId ? [s.formVersionId] : [])));
    const fields: Record<string, string> = {};
    stages.forEach((s) => {
      if (s.formVersionId && !refs.has(s.formVersionId)) fields[`${s.kind}.formVersionId`] = 'این فرم پیدا نشد یا منتشر نشده است.';
    });
    for (const [kind, message] of Object.entries(thresholdProblems(stages, refs))) fields[`${kind}.thresholds`] = message!;
    if (Object.keys(fields).length) throw new BadRequestException({ message: Object.values(fields)[0], fields });

    const before = await this.stored(programId);
    await this.prisma.client.$transaction(async (tx) => {
      const current = await tx.admissionStage.findMany({ where: { programId }, select: { updatedAt: true } });
      const now = current.reduce((m, r) => (r.updatedAt.toISOString() > m ? r.updatedAt.toISOString() : m), '');
      if (now !== input.expectedVersion) throw new ConflictException({ statusCode: 409, message: STALE, code: 'stale' });
      const at = new Date();
      for (const s of stages) {
        const data = {
          enabled: s.enabled,
          formVersionId: s.formVersionId,
          evaluatorRole: s.evaluatorRole,
          passScore: s.passScore,
          acceptScore: s.acceptScore,
          conditionalScore: s.conditionalScore,
          updatedAt: at,
        };
        await tx.admissionStage.upsert({ where: { programId_kind: { programId, kind: s.kind } }, create: { programId, kind: s.kind, ...data }, update: data });
      }
    });
    const changed = stages
      .filter((s) => JSON.stringify(s) !== JSON.stringify(before.stages.find((b) => b.kind === s.kind)))
      .map((s) => ADMISSION_STAGE_LABELS[s.kind].label);
    await this.audit.record({
      actorId: actor.id,
      action: 'program.admission_updated',
      entityType: 'program',
      entityId: programId,
      ip: actor.ip,
      data: { changed, before: before.stages, after: stages },
    });
    return this.view(actor.id, programId);
  }
}
