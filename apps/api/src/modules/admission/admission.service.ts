import { Injectable } from '@nestjs/common';
import { ADMISSION_STAGE_KINDS, defaultStages, type AdmissionStageKind } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';

/** Public service of the admission module for other modules. Names and order only, never forms or thresholds. */
@Injectable()
export class AdmissionService {
  constructor(private readonly prisma: PrismaService) {}

  /** The stages a program uses, in admission order (the defaults until the program configures them). */
  async enabledStages(programId: string): Promise<AdmissionStageKind[]> {
    const rows = await this.prisma.client.admissionStage.findMany({ where: { programId }, select: { kind: true, enabled: true } });
    if (!rows.length) return defaultStages().filter((s) => s.enabled).map((s) => s.kind);
    const on = new Set(rows.filter((r) => r.enabled).map((r) => r.kind as AdmissionStageKind));
    return ADMISSION_STAGE_KINDS.filter((k) => on.has(k) || k === 'application' || k === 'council');
  }
}
