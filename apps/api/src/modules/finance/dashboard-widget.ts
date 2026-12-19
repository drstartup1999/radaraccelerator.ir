import { Injectable, type OnModuleInit } from '@nestjs/common';
import { jalaliToYmd, tehranDayStart, tehranYmd, ymdToJalali } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { DashboardWidgetRegistry } from '../reporting/dashboard-widgets.js';

/** Dashboard: this Jalali month's payments, unpaid orders and payments that need a look (Admin §3). */
@Injectable()
export class FinanceDashboardWidget implements OnModuleInit {
  constructor(
    private readonly registry: DashboardWidgetRegistry,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit() {
    this.registry.register({
      key: 'finance',
      title: 'مالی و پرداخت‌ها',
      order: 60,
      permission: 'finance.view',
      load: async () => {
        const db = this.prisma.client;
        const now = new Date();
        const j = ymdToJalali(tehranYmd(now));
        const monthStart = tehranDayStart(jalaliToYmd({ jy: j.jy, jm: j.jm, jd: 1 }));
        const [paid, awaiting, unknown, failedRefunds, latest] = await Promise.all([
          db.order.aggregate({ where: { paidAt: { gte: monthStart } }, _sum: { totalIrr: true, refundedIrr: true }, _count: { _all: true } }),
          db.order.count({ where: { status: 'awaiting_payment', expiresAt: { gt: now } } }),
          db.paymentTransaction.count({ where: { status: 'unknown' } }),
          db.refund.count({ where: { status: 'failed' } }),
          db.order.findMany({ where: { paidAt: { not: null } }, orderBy: { paidAt: 'desc' }, take: 5, select: { id: true, seq: true, title: true, totalIrr: true, paidAt: true, buyer: true } }),
        ]);
        const net = Number((paid._sum.totalIrr ?? 0n) - (paid._sum.refundedIrr ?? 0n));
        return {
          key: 'finance',
          title: 'مالی و پرداخت‌ها',
          href: '/admin/finance',
          metrics: [
            { label: 'دریافتی خالص این ماه', value: net, money: true, href: '/admin/finance/reports' },
            { label: 'سفارش پرداخت‌شده‌ی این ماه', value: paid._count._all, href: '/admin/finance/orders?status=paid' },
            { label: 'سفارش منتظر پرداخت', value: awaiting, href: '/admin/finance/orders?status=awaiting_payment' },
            { label: 'پرداخت با نتیجه‌ی نامعلوم', value: unknown, href: '/admin/finance/payments?status=open', tone: unknown ? ('danger' as const) : undefined, action: true },
            ...(failedRefunds ? [{ label: 'استرداد ناموفق', value: failedRefunds, href: '/admin/finance/orders?status=refunds', tone: 'danger' as const, action: true }] : []),
          ],
          items: latest.map((o) => ({
            title: `#${o.seq} · ${o.title}`,
            meta: (o.buyer as { companyName?: string } | null)?.companyName ?? '—',
            at: o.paidAt!.toISOString(),
            href: `/admin/finance/orders/${o.id}`,
          })),
          empty: 'هنوز پرداختی ثبت نشده است.',
        };
      },
    });
  }
}
