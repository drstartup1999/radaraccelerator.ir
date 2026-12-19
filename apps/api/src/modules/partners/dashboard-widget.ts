import { Injectable, type OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../core/prisma.service.js';
import { CompaniesService } from '../companies/companies.service.js';
import { DashboardWidgetRegistry } from '../reporting/dashboard-widgets.js';

/** Dashboard: companies' introduction requests to partners that nobody has picked up yet (Admin §3 «pending requests»). */
@Injectable()
export class PartnersDashboardWidget implements OnModuleInit {
  constructor(
    private readonly registry: DashboardWidgetRegistry,
    private readonly prisma: PrismaService,
    private readonly companies: CompaniesService,
  ) {}

  onModuleInit() {
    this.registry.register({
      key: 'partners',
      title: 'درخواست‌های معرفی به شرکا',
      order: 90,
      permission: 'companies.view',
      load: async () => {
        const db = this.prisma.client.partnerRequest;
        const [fresh, latest] = await Promise.all([
          db.count({ where: { status: 'submitted' } }),
          db.findMany({ where: { status: { in: ['submitted', 'in_progress'] } }, orderBy: { createdAt: 'desc' }, take: 3, select: { id: true, companyId: true, status: true, createdAt: true, partner: { select: { name: true } } } }),
        ]);
        const names = await this.companies.names(latest.map((r) => r.companyId));
        return {
          key: 'partners',
          title: 'درخواست‌های معرفی به شرکا',
          href: '/admin/companies/partners/requests',
          metrics: [{ label: 'درخواست معرفی بررسی‌نشده', value: fresh, href: '/admin/companies/partners/requests?status=submitted', action: true }],
          items: latest.map((r) => ({ title: names.get(r.companyId) ?? '—', meta: r.partner.name, at: r.createdAt.toISOString(), href: `/admin/companies/partners/requests/${r.id}`, tone: r.status === 'submitted' ? ('attention' as const) : undefined })),
          empty: 'درخواست بازی نیست.',
        };
      },
    });
  }
}
