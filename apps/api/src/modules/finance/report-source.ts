import { Injectable, type OnModuleInit } from '@nestjs/common';
import { ORDER_STATUS_LABELS, orderNumber, type BuyerSnapshot } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { CompaniesService } from '../companies/companies.service.js';
import { iso, money, reportOptions, ReportSourceRegistry } from '../reporting/report-sources.js';

/** Report source «سفارش‌ها و پرداخت‌ها» (Admin §10.1 "Financial activity"; P-63). Export also needs finance.export (P-59). */
@Injectable()
export class FinanceReportSource implements OnModuleInit {
  constructor(
    private readonly registry: ReportSourceRegistry,
    private readonly prisma: PrismaService,
    private readonly companies: CompaniesService,
  ) {}

  onModuleInit() {
    this.registry.register({
      key: 'orders',
      label: 'سفارش‌ها و پرداخت‌ها',
      description: 'هر سفارش با مبلغ پایه، تخفیف، مالیات و هزینه‌ها، مبلغ کل، استرداد و وضعیت.',
      group: 'مالی و پشتیبانی',
      permission: 'finance.view',
      exportPermission: 'finance.export',
      fields: async () => [
        { key: 'number', label: 'شماره سفارش', type: 'text' },
        { key: 'company', label: 'شرکت', type: 'text' },
        { key: 'title', label: 'عنوان', type: 'text' },
        { key: 'status', label: 'وضعیت', type: 'enum', options: reportOptions(ORDER_STATUS_LABELS) },
        { key: 'base', label: 'مبلغ پایه', type: 'money', sum: true },
        { key: 'discount', label: 'تخفیف', type: 'money', sum: true },
        { key: 'discountCode', label: 'کد تخفیف', type: 'text' },
        { key: 'charges', label: 'مالیات و هزینه‌ها', type: 'money', sum: true },
        { key: 'total', label: 'مبلغ کل', type: 'money', sum: true },
        { key: 'refunded', label: 'مسترد', type: 'money', sum: true },
        { key: 'createdAt', label: 'تاریخ ثبت', type: 'date' },
        { key: 'paidAt', label: 'تاریخ پرداخت', type: 'date' },
      ],
      defaultColumns: ['number', 'company', 'title', 'status', 'total', 'paidAt'],
      defaultSort: { field: 'createdAt', dir: 'desc' },
      load: async (limit) => {
        const list = await this.prisma.client.order.findMany({ orderBy: { seq: 'desc' }, take: limit });
        const names = await this.companies.names([...new Set(list.map((o) => o.companyId))]);
        return list.map((o) => ({
          number: orderNumber(o.seq),
          company: names.get(o.companyId) ?? (o.buyer as unknown as BuyerSnapshot).companyName,
          title: o.title,
          status: o.status,
          base: money(o.baseIrr),
          discount: money(o.discountIrr),
          discountCode: o.discountCode,
          charges: money(o.chargesIrr),
          total: money(o.totalIrr),
          refunded: money(o.refundedIrr),
          createdAt: iso(o.createdAt),
          paidAt: iso(o.paidAt),
        }));
      },
    });
  }
}
