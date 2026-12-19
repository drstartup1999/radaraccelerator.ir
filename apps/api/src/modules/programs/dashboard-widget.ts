import { Injectable, type OnModuleInit } from '@nestjs/common';
import { PROGRAM_STATUS_LABELS, PROGRAM_STATUSES, type ProgramStatus } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { DashboardWidgetRegistry } from '../reporting/dashboard-widgets.js';

/** Dashboard: programs by status, and the running and upcoming ones (Admin §3 «accelerator programs»). */
@Injectable()
export class ProgramsDashboardWidget implements OnModuleInit {
  constructor(
    private readonly registry: DashboardWidgetRegistry,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit() {
    this.registry.register({
      key: 'programs',
      title: 'برنامه‌های شتاب‌دهی',
      order: 30,
      permission: 'programs.view',
      load: async () => {
        const [groups, current] = await Promise.all([
          this.prisma.client.program.groupBy({ by: ['status'], _count: { _all: true } }),
          this.prisma.client.program.findMany({ where: { status: { in: ['ongoing', 'upcoming'] } }, orderBy: [{ status: 'asc' }, { startsOn: 'asc' }], take: 5, select: { id: true, title: true, status: true, startsOn: true } }),
        ]);
        const count = (s: ProgramStatus) => groups.find((g) => g.status === s)?._count._all ?? 0;
        return {
          key: 'programs',
          title: 'برنامه‌های شتاب‌دهی',
          href: '/admin/programs',
          metrics: PROGRAM_STATUSES.filter((s) => s !== 'draft').map((s) => ({ label: PROGRAM_STATUS_LABELS[s], value: count(s), href: `/admin/programs?status=${s}` })),
          items: current.map((p) => ({ title: p.title, meta: PROGRAM_STATUS_LABELS[p.status], at: p.startsOn?.toISOString() ?? null, href: `/admin/programs/${p.id}` })),
          empty: 'برنامه‌ی در حال اجرا یا پیش رویی نیست.',
        };
      },
    });
  }
}
