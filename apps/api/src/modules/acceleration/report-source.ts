import { Injectable, type OnModuleInit } from '@nestjs/common';
import { REPORT_STATUS_LABELS, TASK_PRIORITY_LABELS, TASK_SOURCE_LABELS, TASK_STATUS_LABELS, tehranYmd } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { CompaniesService } from '../companies/companies.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { idOptions, iso, reportOptions, ReportSourceRegistry } from '../reporting/report-sources.js';

const ymd = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
/** A date-only column as an instant inside that Tehran day (noon UTC), so the builder shows the same day. */
const dayCell = (d: Date | null) => (d ? `${ymd(d)}T08:30:00.000Z` : null);

/** Report sources «وظایف» and «گزارش‌های دوره‌ای» (Admin §10.1 "Tasks and reports"; P-63). */
@Injectable()
export class AccelerationReportSources implements OnModuleInit {
  constructor(
    private readonly registry: ReportSourceRegistry,
    private readonly prisma: PrismaService,
    private readonly companies: CompaniesService,
    private readonly programs: ProgramsService,
    private readonly users: UserDirectoryService,
  ) {}

  onModuleInit() {
    this.registry.register({
      key: 'tasks',
      label: 'وظایف',
      description: 'وظایف برنامه و کوچ برای هر شرکت: وضعیت، مهلت، دیرکرد، ایجادکننده و تحویل‌ها.',
      group: 'پیشرفت شرکت‌ها',
      permission: 'companies.view',
      fields: async () => [
        { key: 'title', label: 'عنوان وظیفه', type: 'text' },
        { key: 'company', label: 'شرکت', type: 'text' },
        { key: 'program', label: 'برنامه', type: 'enum', options: idOptions(await this.programs.options()) },
        { key: 'source', label: 'نوع', type: 'enum', options: reportOptions(TASK_SOURCE_LABELS) },
        { key: 'priority', label: 'اولویت', type: 'enum', options: reportOptions(TASK_PRIORITY_LABELS) },
        { key: 'status', label: 'وضعیت', type: 'enum', options: reportOptions(TASK_STATUS_LABELS) },
        { key: 'dueOn', label: 'مهلت', type: 'date' },
        { key: 'overdue', label: 'دیرکرد', type: 'bool' },
        { key: 'submissions', label: 'دفعات تحویل', type: 'number', sum: true },
        { key: 'createdBy', label: 'ایجادکننده', type: 'text' },
        { key: 'createdAt', label: 'تاریخ ایجاد', type: 'date' },
        { key: 'completedAt', label: 'تاریخ انجام', type: 'date' },
      ],
      defaultColumns: ['title', 'company', 'program', 'status', 'dueOn', 'overdue'],
      defaultSort: { field: 'dueOn', dir: 'asc' },
      load: async (limit) => {
        const list = await this.prisma.client.task.findMany({
          orderBy: { createdAt: 'desc' },
          take: limit,
          select: { title: true, companyId: true, programId: true, source: true, priority: true, status: true, dueOn: true, createdById: true, createdAt: true, completedAt: true, _count: { select: { submissions: true } } },
        });
        const [names, people] = await Promise.all([this.companies.names([...new Set(list.map((t) => t.companyId))]), this.users.basics([...new Set(list.map((t) => t.createdById))])]);
        const today = tehranYmd(new Date());
        return list.map((t) => ({
          title: t.title,
          company: names.get(t.companyId) ?? null,
          program: t.programId,
          source: t.source,
          priority: t.priority,
          status: t.status,
          dueOn: dayCell(t.dueOn),
          overdue: !!t.dueOn && (t.status === 'open' || t.status === 'revision') && ymd(t.dueOn)! < today,
          submissions: t._count.submissions,
          createdBy: people.get(t.createdById)?.fullName ?? null,
          createdAt: iso(t.createdAt),
          completedAt: iso(t.completedAt),
        }));
      },
    });

    this.registry.register({
      key: 'periodic_reports',
      label: 'گزارش‌های دوره‌ای',
      description: 'گزارش‌های دوره‌ای که شرکت‌ها شروع کرده‌اند: دوره، مهلت، وضعیت، دفعات ارسال و بررسی.',
      group: 'پیشرفت شرکت‌ها',
      permission: 'companies.view',
      fields: async () => [
        { key: 'activity', label: 'فعالیت گزارش', type: 'text' },
        { key: 'company', label: 'شرکت', type: 'text' },
        { key: 'program', label: 'برنامه', type: 'enum', options: idOptions(await this.programs.options()) },
        { key: 'dueOn', label: 'مهلت دوره', type: 'date' },
        { key: 'status', label: 'وضعیت', type: 'enum', options: reportOptions(REPORT_STATUS_LABELS) },
        { key: 'submissions', label: 'دفعات ارسال', type: 'number', sum: true },
        { key: 'lastSubmittedAt', label: 'آخرین ارسال', type: 'date' },
        { key: 'late', label: 'ارسال بعد از مهلت', type: 'bool' },
        { key: 'reviewedAt', label: 'آخرین بررسی', type: 'date' },
      ],
      defaultColumns: ['activity', 'company', 'dueOn', 'status', 'lastSubmittedAt'],
      defaultSort: { field: 'dueOn', dir: 'desc' },
      load: async (limit) => {
        const list = await this.prisma.client.companyReport.findMany({
          orderBy: { createdAt: 'desc' },
          take: limit,
          select: { companyId: true, programId: true, dueOn: true, status: true, activity: { select: { title: true } }, submissions: { select: { submittedAt: true, reviewedAt: true }, orderBy: { number: 'asc' } } },
        });
        const names = await this.companies.names([...new Set(list.map((r) => r.companyId))]);
        return list.map((r) => {
          const first = r.submissions[0];
          const last = r.submissions.at(-1);
          const reviewed = r.submissions.map((s) => s.reviewedAt).filter((d): d is Date => !!d).at(-1) ?? null;
          return {
            activity: r.activity.title,
            company: names.get(r.companyId) ?? null,
            program: r.programId,
            dueOn: dayCell(r.dueOn),
            status: r.status,
            submissions: r.submissions.length,
            lastSubmittedAt: iso(last?.submittedAt),
            late: first ? tehranYmd(first.submittedAt) > ymd(r.dueOn)! : false,
            reviewedAt: iso(reviewed),
          };
        });
      },
    });
  }
}
