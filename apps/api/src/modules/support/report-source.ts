import { Injectable, type OnModuleInit } from '@nestjs/common';
import { TICKET_PRIORITY_LABELS, TICKET_STATUS_LABELS, ticketNumber } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { CompaniesService } from '../companies/companies.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { idOptions, iso, reportOptions, ReportSourceRegistry } from '../reporting/report-sources.js';

const minutes = (a: Date, b: Date | null) => (b ? Math.round((b.getTime() - a.getTime()) / 60_000) : null);

/** Report source «تیکت‌های پشتیبانی» (Admin §10.1 "Support tickets"; P-63). Internal notes never appear here. */
@Injectable()
export class SupportReportSource implements OnModuleInit {
  constructor(
    private readonly registry: ReportSourceRegistry,
    private readonly prisma: PrismaService,
    private readonly companies: CompaniesService,
    private readonly users: UserDirectoryService,
  ) {}

  onModuleInit() {
    this.registry.register({
      key: 'tickets',
      label: 'تیکت‌های پشتیبانی',
      description: 'تیکت‌ها با دسته، اولویت، وضعیت، کارشناس، زمان اولین پاسخ و حل، و امتیاز رضایت.',
      group: 'مالی و پشتیبانی',
      permission: 'support.view',
      fields: async () => {
        const categories = await this.prisma.client.ticketCategory.findMany({ select: { id: true, name: true }, orderBy: { position: 'asc' } });
        return [
          { key: 'number', label: 'شماره تیکت', type: 'text' },
          { key: 'subject', label: 'موضوع', type: 'text' },
          { key: 'company', label: 'شرکت', type: 'text' },
          { key: 'category', label: 'دسته', type: 'enum', options: idOptions(categories) },
          { key: 'priority', label: 'اولویت', type: 'enum', options: reportOptions(TICKET_PRIORITY_LABELS) },
          { key: 'status', label: 'وضعیت', type: 'enum', options: reportOptions(TICKET_STATUS_LABELS) },
          { key: 'assignee', label: 'کارشناس مسئول', type: 'text' },
          { key: 'createdAt', label: 'تاریخ ایجاد', type: 'date' },
          { key: 'firstResponseMinutes', label: 'زمان اولین پاسخ (دقیقه)', type: 'number' },
          { key: 'resolvedAt', label: 'تاریخ بسته شدن', type: 'date' },
          { key: 'resolutionMinutes', label: 'زمان حل (دقیقه)', type: 'number' },
          { key: 'rating', label: 'امتیاز رضایت', type: 'number' },
          { key: 'outsideHours', label: 'خارج از ساعات کاری', type: 'bool' },
        ];
      },
      defaultColumns: ['number', 'subject', 'company', 'priority', 'status', 'createdAt'],
      defaultSort: { field: 'createdAt', dir: 'desc' },
      load: async (limit) => {
        const list = await this.prisma.client.supportTicket.findMany({ orderBy: { seq: 'desc' }, take: limit });
        const [names, people] = await Promise.all([
          this.companies.names([...new Set(list.map((t) => t.companyId))]),
          this.users.basics([...new Set(list.map((t) => t.assigneeId).filter((x): x is string => !!x))]),
        ]);
        return list.map((t) => ({
          number: ticketNumber(t.seq),
          subject: t.subject,
          company: names.get(t.companyId) ?? null,
          category: t.categoryId,
          priority: t.priority,
          status: t.status,
          assignee: t.assigneeId ? (people.get(t.assigneeId)?.fullName ?? null) : null,
          createdAt: iso(t.createdAt),
          firstResponseMinutes: minutes(t.createdAt, t.firstResponseAt),
          resolvedAt: iso(t.resolvedAt),
          resolutionMinutes: minutes(t.createdAt, t.resolvedAt),
          rating: t.rating,
          outsideHours: t.outsideHours,
        }));
      },
    });
  }
}
