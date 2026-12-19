import { Injectable, type OnModuleInit } from '@nestjs/common';
import { TICKET_PRIORITY_LABELS, TICKET_STATUS_LABELS, type TicketPriority, type TicketStatus } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { DashboardWidgetRegistry } from '../reporting/dashboard-widgets.js';

/** Dashboard: open support tickets and their statuses (Admin §3). */
@Injectable()
export class SupportDashboardWidget implements OnModuleInit {
  constructor(
    private readonly registry: DashboardWidgetRegistry,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit() {
    this.registry.register({
      key: 'support',
      title: 'پشتیبانی',
      order: 50,
      permission: 'support.view',
      load: async () => {
        const db = this.prisma.client.supportTicket;
        const active = { status: { not: 'closed' } };
        const [open, awaiting, unassigned, urgent, top] = await Promise.all([
          db.count({ where: active }),
          db.count({ where: { ...active, lastFromCustomer: true } }),
          db.count({ where: { ...active, assigneeId: null } }),
          db.count({ where: { ...active, priority: 'urgent' } }),
          db.findMany({ where: active, orderBy: [{ priorityRank: 'desc' }, { lastActivityAt: 'desc' }], take: 5, select: { id: true, seq: true, subject: true, priority: true, status: true, lastActivityAt: true } }),
        ]);
        return {
          key: 'support',
          title: 'پشتیبانی',
          href: '/admin/support',
          metrics: [
            { label: 'تیکت باز', value: open, href: '/admin/support' },
            { label: 'تیکت منتظر پاسخ پشتیبانی', value: awaiting, href: '/admin/support?filter=awaiting', tone: awaiting ? ('attention' as const) : undefined, action: true },
            { label: 'تیکت بدون مسئول', value: unassigned, href: '/admin/support?filter=unassigned', action: true },
            { label: 'فوری', value: urgent, href: '/admin/support?priority=urgent', tone: urgent ? ('danger' as const) : undefined },
          ],
          items: top.map((t) => ({
            title: `#${t.seq} · ${t.subject}`,
            meta: `${TICKET_STATUS_LABELS[t.status as TicketStatus] ?? t.status} · ${TICKET_PRIORITY_LABELS[t.priority as TicketPriority] ?? t.priority}`,
            at: t.lastActivityAt.toISOString(),
            href: `/admin/support/${t.id}`,
            tone: t.priority === 'urgent' ? ('danger' as const) : undefined,
          })),
          empty: 'تیکت بازی نیست.',
        };
      },
    });
  }
}
