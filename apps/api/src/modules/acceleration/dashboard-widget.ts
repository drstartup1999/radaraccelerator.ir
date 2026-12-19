import { Injectable, type OnModuleInit } from '@nestjs/common';
import { tehranDayStart, tehranYmd } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { DashboardWidgetRegistry } from '../reporting/dashboard-widgets.js';

/** Dashboard: outstanding and overdue company reports and tasks, and reports waiting for review (Admin §3). */
@Injectable()
export class AccelerationDashboardWidget implements OnModuleInit {
  constructor(
    private readonly registry: DashboardWidgetRegistry,
    private readonly prisma: PrismaService,
    private readonly programs: ProgramsService,
  ) {}

  onModuleInit() {
    this.registry.register({
      key: 'acceleration',
      title: 'گزارش‌ها و کارهای شرکت‌ها',
      order: 35,
      permission: 'programs.view',
      load: async () => {
        const db = this.prisma.client;
        // Due dates are calendar days: a report due today is not overdue until tomorrow (Tehran).
        const today = tehranDayStart(tehranYmd(new Date()));
        const lateReport = { status: { in: ['draft', 'revision'] }, dueOn: { lt: today } };
        const lateTask = { status: { in: ['open', 'revision'] }, dueOn: { lt: today } };
        const [reports, tasks, toReview, byProgramR, byProgramT] = await Promise.all([
          db.companyReport.count({ where: lateReport }),
          db.task.count({ where: lateTask }),
          db.companyReport.count({ where: { status: 'submitted' } }),
          db.companyReport.groupBy({ by: ['programId'], where: lateReport, _count: { _all: true } }),
          db.task.groupBy({ by: ['programId'], where: lateTask, _count: { _all: true } }),
        ]);
        const ids = [...new Set([...byProgramR, ...byProgramT].map((g) => g.programId))];
        const titles = await this.programs.titles(ids);
        const rows = ids
          .map((id) => ({ id, r: byProgramR.find((g) => g.programId === id)?._count._all ?? 0, t: byProgramT.find((g) => g.programId === id)?._count._all ?? 0 }))
          .sort((a, b) => b.r + b.t - (a.r + a.t))
          .slice(0, 5);
        return {
          key: 'acceleration',
          title: 'گزارش‌ها و کارهای شرکت‌ها',
          href: '/admin/programs',
          metrics: [
            { label: 'گزارش دوره‌ای عقب‌افتاده', value: reports, tone: reports ? ('danger' as const) : undefined },
            { label: 'کار عقب‌افتاده', value: tasks, tone: tasks ? ('attention' as const) : undefined },
            { label: 'گزارش منتظر بازبینی کوچ', value: toReview },
          ],
          items: rows.map((x) => ({
            title: titles.get(x.id) ?? '—',
            meta: [x.r ? `${x.r} گزارش عقب‌افتاده` : null, x.t ? `${x.t} کار عقب‌افتاده` : null].filter(Boolean).join(' · '),
            href: `/admin/programs/${x.id}/${x.r ? 'reports' : 'tasks'}`,
            tone: 'attention' as const,
          })),
          empty: 'گزارش یا کار عقب‌افتاده‌ای نیست.',
        };
      },
    });
  }
}
