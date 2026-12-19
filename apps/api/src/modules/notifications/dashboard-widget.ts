import { Injectable, type OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../core/prisma.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { DashboardWidgetRegistry } from '../reporting/dashboard-widgets.js';

/** Dashboard: the latest announcements sent to companies (Admin §3 «important notifications and announcements»). */
@Injectable()
export class AnnouncementsDashboardWidget implements OnModuleInit {
  constructor(
    private readonly registry: DashboardWidgetRegistry,
    private readonly prisma: PrismaService,
    private readonly programs: ProgramsService,
  ) {}

  onModuleInit() {
    this.registry.register({
      key: 'announcements',
      title: 'اطلاعیه‌های اخیر',
      order: 70,
      permission: 'support.view',
      load: async () => {
        const rows = await this.prisma.client.announcement.findMany({ orderBy: { createdAt: 'desc' }, take: 4, select: { id: true, title: true, programId: true, createdAt: true, _count: { select: { recipients: true } } } });
        const titles = await this.programs.titles(rows.map((r) => r.programId).filter((x): x is string => !!x));
        return {
          key: 'announcements',
          title: 'اطلاعیه‌های اخیر',
          href: '/admin/support/announcements',
          metrics: [],
          items: rows.map((a) => ({
            title: a.title,
            meta: `${a.programId ? titles.get(a.programId) ?? 'یک برنامه' : 'همه‌ی شرکت‌ها'} · ${a._count.recipients} شرکت`,
            at: a.createdAt.toISOString(),
            href: '/admin/support/announcements',
          })),
          empty: 'هنوز اطلاعیه‌ای فرستاده نشده است.',
        };
      },
    });
  }
}
