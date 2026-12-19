import { Injectable, type OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../core/prisma.service.js';
import { DashboardWidgetRegistry } from '../reporting/dashboard-widgets.js';

/** Dashboard: new messages from the public contact form (Admin §3 «pending requests»). */
@Injectable()
export class ContactDashboardWidget implements OnModuleInit {
  constructor(
    private readonly registry: DashboardWidgetRegistry,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit() {
    this.registry.register({
      key: 'contact',
      title: 'پیام‌های فرم تماس',
      order: 80,
      permission: 'content.view',
      load: async () => {
        const db = this.prisma.client.contactMessage;
        const [fresh, latest] = await Promise.all([
          db.count({ where: { status: 'new' } }),
          db.findMany({ where: { status: { in: ['new', 'read'] } }, orderBy: { createdAt: 'desc' }, take: 3, select: { id: true, name: true, topic: true, status: true, createdAt: true } }),
        ]);
        return {
          key: 'contact',
          title: 'پیام‌های فرم تماس',
          href: '/admin/content/messages',
          metrics: [{ label: 'پیام تماس خوانده‌نشده', value: fresh, href: '/admin/content/messages?status=new', action: true }],
          items: latest.map((m) => ({ title: m.name, meta: m.topic, at: m.createdAt.toISOString(), href: `/admin/content/messages?status=${m.status}`, tone: m.status === 'new' ? ('attention' as const) : undefined })),
          empty: 'پیام بی‌پاسخی نیست.',
        };
      },
    });
  }
}
