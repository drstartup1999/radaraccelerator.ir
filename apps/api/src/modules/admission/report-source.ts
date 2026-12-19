import { Injectable, type OnModuleInit } from '@nestjs/common';
import { ADMISSION_OUTCOME_LABELS, ADMISSION_STAGE_KINDS, stageLabel } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { CompaniesService } from '../companies/companies.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { idOptions, iso, reportOptions, ReportSourceRegistry } from '../reporting/report-sources.js';

const APPLICATION_STATUS_LABELS = { draft: 'پیش‌نویس', submitted: 'ارسال‌شده' };
const BASIS_LABELS = { council: 'نتیجه‌ی شورا', held_stage: 'رد در مرحله‌ی میانی' };

/** Report source «پذیرش و نتایج ارزیابی»: one row per application with its council result and decision (P-63). */
@Injectable()
export class AdmissionReportSource implements OnModuleInit {
  constructor(
    private readonly registry: ReportSourceRegistry,
    private readonly prisma: PrismaService,
    private readonly companies: CompaniesService,
    private readonly programs: ProgramsService,
  ) {}

  onModuleInit() {
    this.registry.register({
      key: 'applications',
      label: 'پذیرش و نتایج ارزیابی',
      description: 'درخواست‌های پذیرش: وضعیت، امتیاز و نتیجه‌ی شورا، تصمیم اعلام‌شده و شرط‌ها.',
      group: 'شرکت‌ها و برنامه‌ها',
      permission: 'programs.view',
      fields: async () => [
        { key: 'company', label: 'شرکت', type: 'text' },
        { key: 'program', label: 'برنامه', type: 'enum', options: idOptions(await this.programs.options()) },
        { key: 'status', label: 'وضعیت درخواست', type: 'enum', options: reportOptions(APPLICATION_STATUS_LABELS) },
        { key: 'createdAt', label: 'تاریخ شروع', type: 'date' },
        { key: 'submittedAt', label: 'تاریخ ارسال', type: 'date' },
        { key: 'evaluations', label: 'ارزیابی‌های ثبت‌شده', type: 'number', sum: true },
        { key: 'councilScore', label: 'امتیاز شورا', type: 'number' },
        { key: 'councilOutcome', label: 'نتیجه‌ی محاسبه‌شده‌ی شورا', type: 'enum', options: reportOptions(ADMISSION_OUTCOME_LABELS) },
        { key: 'decision', label: 'تصمیم اعلام‌شده', type: 'enum', options: reportOptions(ADMISSION_OUTCOME_LABELS) },
        { key: 'basis', label: 'مبنای تصمیم', type: 'enum', options: reportOptions(BASIS_LABELS) },
        { key: 'stage', label: 'مرحله‌ی رد', type: 'enum', options: ADMISSION_STAGE_KINDS.map((k) => ({ value: k, label: stageLabel(k) })) },
        { key: 'announcedAt', label: 'تاریخ اعلام', type: 'date' },
        { key: 'conditionsMetAt', label: 'تاریخ تحقق شرط‌ها', type: 'date' },
      ],
      defaultColumns: ['company', 'program', 'status', 'submittedAt', 'councilScore', 'decision'],
      defaultSort: { field: 'submittedAt', dir: 'desc' },
      load: async (limit) => {
        const list = await this.prisma.client.application.findMany({
          orderBy: { createdAt: 'desc' },
          take: limit,
          select: {
            companyId: true, programId: true, status: true, createdAt: true, submittedAt: true,
            _count: { select: { evaluations: { where: { status: 'submitted' } } } },
            councilResult: { select: { score: true, outcome: true } },
            decision: { select: { outcome: true, basis: true, stage: true, announcedAt: true, conditionsMetAt: true } },
          },
        });
        const names = await this.companies.names([...new Set(list.map((a) => a.companyId))]);
        return list.map((a) => ({
          company: names.get(a.companyId) ?? null,
          program: a.programId,
          status: a.status,
          createdAt: iso(a.createdAt),
          submittedAt: iso(a.submittedAt),
          evaluations: a._count.evaluations,
          councilScore: a.councilResult ? Number(a.councilResult.score) : null,
          councilOutcome: a.councilResult?.outcome ?? null,
          decision: a.decision?.outcome ?? null,
          basis: a.decision?.basis ?? null,
          stage: a.decision?.stage ?? null,
          announcedAt: iso(a.decision?.announcedAt),
          conditionsMetAt: iso(a.decision?.conditionsMetAt),
        }));
      },
    });
  }
}
