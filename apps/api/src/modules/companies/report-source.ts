import { Injectable, type OnModuleInit } from '@nestjs/common';
import { POSITION_REPORT_LABELS } from '@radar/contracts';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { idOptions, iso, reportOptions, ReportSourceRegistry } from '../reporting/report-sources.js';
import { CompaniesService } from './companies.service.js';

/** Report source «شرکت‌ها و چرخه‌ی عمر»: one row per company in a program (P-63). */
@Injectable()
export class CompaniesReportSource implements OnModuleInit {
  constructor(
    private readonly registry: ReportSourceRegistry,
    private readonly companies: CompaniesService,
    private readonly programs: ProgramsService,
    private readonly users: UserDirectoryService,
  ) {}

  onModuleInit() {
    this.registry.register({
      key: 'enrollments',
      label: 'شرکت‌ها و چرخه‌ی عمر',
      description: 'هر شرکت در هر برنامه: سطح چرخه‌ی عمر، تاریخ عضویت، فارغ‌التحصیلی، اعضا و کوچ‌ها.',
      group: 'شرکت‌ها و برنامه‌ها',
      permission: 'companies.view',
      fields: async () => [
        { key: 'company', label: 'شرکت', type: 'text' },
        { key: 'nationalId', label: 'شناسه‌ی ملی', type: 'text' },
        { key: 'sector', label: 'حوزه‌ی فعالیت', type: 'text' },
        { key: 'city', label: 'شهر', type: 'text' },
        { key: 'program', label: 'برنامه', type: 'enum', options: idOptions(await this.programs.options()) },
        { key: 'position', label: 'سطح و وضعیت', type: 'enum', options: reportOptions(POSITION_REPORT_LABELS) },
        { key: 'enrolledAt', label: 'تاریخ ورود به برنامه', type: 'date' },
        { key: 'updatedAt', label: 'آخرین تغییر وضعیت', type: 'date' },
        { key: 'graduatedAt', label: 'تاریخ فارغ‌التحصیلی', type: 'date' },
        { key: 'members', label: 'تعداد اعضای تیم', type: 'number', sum: true },
        { key: 'coaches', label: 'کوچ‌ها', type: 'text' },
        { key: 'registeredAt', label: 'تاریخ ثبت‌نام شرکت', type: 'date' },
      ],
      defaultColumns: ['company', 'program', 'position', 'enrolledAt', 'coaches'],
      defaultSort: { field: 'enrolledAt', dir: 'desc' },
      load: async (limit) => {
        const rows = await this.companies.enrollmentRows(limit);
        const people = await this.users.basics([...new Set(rows.flatMap((r) => r.coachIds))]);
        return rows.map((r) => ({
          company: r.companyName,
          nationalId: r.nationalId,
          sector: r.sector,
          city: r.city,
          program: r.programId,
          position: r.position,
          enrolledAt: iso(r.enrolledAt),
          updatedAt: iso(r.updatedAt),
          graduatedAt: iso(r.graduatedAt),
          members: r.members,
          coaches: r.coachIds.map((id) => people.get(id)?.fullName).filter(Boolean).join('، ') || null,
          registeredAt: iso(r.companyCreatedAt),
        }));
      },
    });
  }
}
