import { Injectable, type OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../core/prisma.service.js';
import { DashboardWidgetRegistry } from '../reporting/dashboard-widgets.js';

const WEEK_MS = 7 * 24 * 3600 * 1000;

/** Dashboard: upcoming classes, sessions, meetings and other scheduled activities (Admin §3). */
@Injectable()
export class CalendarDashboardWidget implements OnModuleInit {
  constructor(
    private readonly registry: DashboardWidgetRegistry,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit() {
    this.registry.register({
      key: 'calendar',
      title: 'برنامه‌های پیش رو',
      order: 40,
      permission: 'programs.view',
      load: async () => {
        const now = new Date();
        const db = this.prisma.client.calendarEvent;
        const upcoming = { status: 'scheduled', startsAt: { gte: now } };
        const [week, next] = await Promise.all([
          db.count({ where: { ...upcoming, startsAt: { gte: now, lt: new Date(now.getTime() + WEEK_MS) } } }),
          db.findMany({ where: upcoming, orderBy: { startsAt: 'asc' }, take: 5, select: { id: true, title: true, startsAt: true, location: true, type: { select: { label: true } } } }),
        ]);
        return {
          key: 'calendar',
          title: 'برنامه‌های پیش رو',
          href: '/admin/programs/calendar',
          metrics: [{ label: 'رویداد در ۷ روز آینده', value: week, href: '/admin/programs/calendar' }],
          items: next.map((e) => ({ title: e.title, meta: [e.type.label, e.location].filter(Boolean).join(' · '), at: e.startsAt.toISOString(), href: `/admin/programs/calendar/${e.id}` })),
          empty: 'رویداد پیش رویی در تقویم نیست.',
        };
      },
    });
  }
}
