import { BadRequestException, Injectable } from '@nestjs/common';
import {
  FINANCE_EXPORT_MAX_ROWS,
  FINANCE_REPORT_PRESETS,
  GATEWAY_PROVIDER_LABELS,
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  REFUND_STATUS_LABELS,
  financeBucketLabel,
  financeBucketOf,
  financeBuckets,
  financeReportPreset,
  invoiceNumber,
  orderNumber,
  refundNumber,
  tehranDayEnd,
  tehranDayStart,
  tehranYmd,
  toCsv,
  ymdSpan,
  ymdToJalali,
  type BuyerSnapshot,
  type FinanceExportKind,
  type FinanceReport,
  type FinanceReportCourseRow,
  type FinanceReportQuery,
  type GatewayProvider,
  type OrderStatus,
  type PaymentStatus,
  type PriceLine,
  type RefundStatus,
} from '@radar/contracts';
import type { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CompaniesService } from '../companies/companies.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import type { Actor } from './finance-admin.service.js';
import { OPEN_PAYMENTS } from './orders.service.js';

const num = (v: bigint | null | undefined) => Number(v ?? 0n);
const PAID: OrderStatus[] = ['paid', 'partially_refunded', 'refunded'];
const pad = (n: number) => String(n).padStart(2, '0');
const hm = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** «1405/09/27 14:30» in Tehran time, Latin digits (what a spreadsheet sorts and filters well). */
function jalaliStamp(d: Date | null): string {
  if (!d) return '';
  const j = ymdToJalali(tehranYmd(d));
  return `${j.jy}/${pad(j.jm)}/${pad(j.jd)} ${hm.format(d)}`;
}

interface Range {
  from: string;
  to: string;
  start: Date;
  end: Date;
}

/**
 * Finance › reports and exports (7.1d, P-59; Finance §9; Admin §8.2). Revenue counts orders by the day they were
 * paid; refunds by the day they were made. Reading needs finance.view; every CSV file needs the sensitive
 * finance.export and leaves an audit record of who took which rows.
 */
@Injectable()
export class FinanceReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly companies: CompaniesService,
    private readonly users: UserDirectoryService,
  ) {}

  /** The query's range, or the last 30 Tehran days when none is given. */
  private range(q: { from: string; to: string }): Range {
    const today = tehranYmd(new Date());
    const fallback = financeReportPreset('30d', today);
    const from = q.from || (q.to ? q.to : fallback.from);
    const to = q.to || (q.from ? today : fallback.to);
    if (from > to) throw new BadRequestException({ message: 'تاریخ «از» باید پیش از «تا» باشد.', fields: { from: 'پیش از «تا» باشد.' } });
    return { from, to, start: tehranDayStart(from), end: tehranDayEnd(to) };
  }

  private scope(q: { course: string; company: string }): Prisma.OrderWhereInput {
    return { ...(q.course ? { courseId: q.course } : {}), ...(q.company ? { companyId: q.company } : {}) };
  }

  async report(query: FinanceReportQuery, canExport: boolean): Promise<FinanceReport> {
    const r = this.range(query);
    const scope = this.scope(query);
    const during = { gte: r.start, lte: r.end };
    const [paid, refunds, statusCounts, payments, courseRows] = await Promise.all([
      this.prisma.client.order.findMany({
        where: { ...scope, status: { in: PAID }, paidAt: during },
        select: { courseId: true, title: true, companyId: true, baseIrr: true, discountIrr: true, discountCodeId: true, discountCode: true, charges: true, chargesIrr: true, totalIrr: true, paidAt: true },
      }),
      this.prisma.client.refund.findMany({
        where: { createdAt: during, order: scope },
        select: { amountIrr: true, status: true, createdAt: true, payment: { select: { duplicate: true } }, order: { select: { courseId: true, title: true, companyId: true } } },
      }),
      this.prisma.client.order.groupBy({ by: ['status'], where: { ...scope, createdAt: during }, _count: { _all: true } }),
      this.prisma.client.paymentTransaction.groupBy({ by: ['status', 'duplicate'], where: { createdAt: during, order: scope }, _count: { _all: true }, _sum: { amountIrr: true } }),
      this.prisma.client.order.findMany({ where: { courseId: { not: null } }, distinct: ['courseId'], orderBy: { createdAt: 'desc' }, select: { courseId: true, title: true } }),
    ]);

    // Revenue and its parts.
    const okRefunds = refunds.filter((x) => x.status === 'succeeded');
    const mainRefunds = okRefunds.filter((x) => !x.payment.duplicate);
    const sum = <T>(rows: T[], f: (x: T) => bigint) => rows.reduce((s, x) => s + f(x), 0n);
    const grossIrr = num(sum(paid, (o) => o.totalIrr));
    const refundsIrr = num(sum(mainRefunds, (x) => x.amountIrr));

    // Chart buckets.
    const { bucket, keys } = financeBuckets(r.from, r.to);
    const withYear = bucket === 'month' && keys[0]!.split('-')[0] !== keys.at(-1)!.split('-')[0];
    const series = new Map(keys.map((k) => [k, { key: k, label: financeBucketLabel(k, bucket, withYear), grossIrr: 0, refundsIrr: 0 }]));
    for (const o of paid) series.get(financeBucketOf(tehranYmd(o.paidAt!), bucket))!.grossIrr += num(o.totalIrr);
    for (const x of mainRefunds) {
      const b = series.get(financeBucketOf(tehranYmd(x.createdAt), bucket));
      if (b) b.refundsIrr += num(x.amountIrr);
    }

    // By course.
    const courses = new Map<string, FinanceReportCourseRow>();
    const courseRow = (courseId: string | null, title: string) => {
      const k = courseId ?? `title:${title}`;
      let row = courses.get(k);
      if (!row) courses.set(k, (row = { courseId, title, orders: 0, grossIrr: 0, discountIrr: 0, refundsIrr: 0, netIrr: 0 }));
      return row;
    };
    for (const o of paid) {
      const row = courseRow(o.courseId, o.title);
      row.orders += 1;
      row.grossIrr += num(o.totalIrr);
      row.discountIrr += num(o.discountIrr);
    }
    for (const x of mainRefunds) courseRow(x.order.courseId, x.order.title).refundsIrr += num(x.amountIrr);
    for (const row of courses.values()) row.netIrr = row.grossIrr - row.refundsIrr;

    // Tax and charges, by label.
    const charges = new Map<string, { label: string; orders: number; amountIrr: number }>();
    for (const o of paid) {
      for (const line of o.charges as unknown as PriceLine[]) {
        if (!line.amountIrr) continue;
        const c = charges.get(line.label) ?? { label: line.label, orders: 0, amountIrr: 0 };
        c.orders += 1;
        c.amountIrr += line.amountIrr;
        charges.set(line.label, c);
      }
    }

    // Discount codes used on paid orders.
    const discounts = new Map<string, { codeId: string | null; code: string; uses: number; discountIrr: number }>();
    for (const o of paid) {
      if (!o.discountCode || !o.discountIrr) continue;
      const k = o.discountCodeId ?? o.discountCode;
      const d = discounts.get(k) ?? { codeId: o.discountCodeId, code: o.discountCode, uses: 0, discountIrr: 0 };
      d.uses += 1;
      d.discountIrr += num(o.discountIrr);
      discounts.set(k, d);
    }

    // Companies by net amount.
    const byCompany = new Map<string, { companyId: string; orders: number; netIrr: number }>();
    const companyRow = (id: string) => {
      let row = byCompany.get(id);
      if (!row) byCompany.set(id, (row = { companyId: id, orders: 0, netIrr: 0 }));
      return row;
    };
    for (const o of paid) {
      const row = companyRow(o.companyId);
      row.orders += 1;
      row.netIrr += num(o.totalIrr);
    }
    for (const x of mainRefunds) companyRow(x.order.companyId).netIrr -= num(x.amountIrr);
    const top = [...byCompany.values()].sort((a, b) => b.netIrr - a.netIrr || b.orders - a.orders).slice(0, 10);
    const names = await this.companies.names([...new Set([...top.map((c) => c.companyId), ...(query.company ? [query.company] : [])])]);

    // Orders and payments in the range.
    const byStatus = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0])) as Record<OrderStatus, number>;
    for (const g of statusCounts) if (g.status in byStatus) byStatus[g.status as OrderStatus] = g._count._all;
    const pay = { succeeded: 0, succeededIrr: 0, failed: 0, open: 0, duplicate: 0, duplicateIrr: 0 };
    for (const g of payments) {
      if (g.status === 'succeeded' && g.duplicate) {
        pay.duplicate += g._count._all;
        pay.duplicateIrr += num(g._sum.amountIrr);
      } else if (g.status === 'succeeded') {
        pay.succeeded += g._count._all;
        pay.succeededIrr += num(g._sum.amountIrr);
      } else if ((OPEN_PAYMENTS as string[]).includes(g.status)) pay.open += g._count._all;
      else pay.failed += g._count._all;
    }

    const courseOptions = courseRows.filter((c) => c.courseId).map((c) => ({ id: c.courseId!, title: c.title }));
    const today = tehranYmd(new Date());
    const preset = FINANCE_REPORT_PRESETS.find((p) => {
      const x = financeReportPreset(p, today);
      return x.from === r.from && x.to === r.to;
    });
    return {
      range: { from: r.from, to: r.to, days: ymdSpan(r.from, r.to), bucket, preset: preset ?? null },
      filters: {
        course: query.course ? { id: query.course, title: courseOptions.find((c) => c.id === query.course)?.title ?? 'دوره' } : null,
        company: query.company ? { id: query.company, name: names.get(query.company) ?? 'شرکت' } : null,
      },
      courses: courseOptions,
      totals: {
        grossIrr,
        baseIrr: num(sum(paid, (o) => o.baseIrr)),
        discountIrr: num(sum(paid, (o) => o.discountIrr)),
        chargesIrr: num(sum(paid, (o) => o.chargesIrr)),
        refundsIrr,
        netIrr: grossIrr - refundsIrr,
        paidOrders: paid.length,
        averageIrr: paid.length ? Math.round(grossIrr / paid.length) : 0,
      },
      orders: { total: Object.values(byStatus).reduce((a, b) => a + b, 0), byStatus },
      payments: pay,
      refunds: {
        succeeded: okRefunds.length,
        amountIrr: num(sum(okRefunds, (x) => x.amountIrr)),
        duplicateIrr: num(sum(okRefunds.filter((x) => x.payment.duplicate), (x) => x.amountIrr)),
        failed: refunds.filter((x) => x.status === 'failed').length,
      },
      series: [...series.values()],
      byCourse: [...courses.values()].sort((a, b) => b.netIrr - a.netIrr || b.orders - a.orders),
      charges: [...charges.values()].sort((a, b) => b.amountIrr - a.amountIrr),
      discounts: [...discounts.values()].sort((a, b) => b.discountIrr - a.discountIrr || b.uses - a.uses),
      companies: top.map((c) => ({ ...c, name: names.get(c.companyId) ?? 'شرکت' })),
      canExport,
    };
  }

  /** One CSV file of orders, payments or refunds in the range; amounts in exact rials. */
  async exportCsv(actor: Actor, query: FinanceReportQuery & { kind: FinanceExportKind }): Promise<{ filename: string; body: string; rows: number }> {
    const r = this.range(query);
    const scope = this.scope(query);
    const during = { gte: r.start, lte: r.end };
    const take = FINANCE_EXPORT_MAX_ROWS + 1;
    let header: string[];
    let rows: (string | number | null)[][];

    if (query.kind === 'orders') {
      const list = await this.prisma.client.order.findMany({ where: { ...scope, createdAt: during }, orderBy: { seq: 'asc' }, take, include: { invoice: true } });
      this.cap(list.length);
      const names = await this.companies.names([...new Set(list.map((o) => o.companyId))]);
      header = ['شماره سفارش', 'شماره فاکتور', 'تاریخ ثبت', 'تاریخ پرداخت', 'شرکت', 'شناسه ملی', 'عنوان', 'کد تخفیف', 'مبلغ پایه (ریال)', 'تخفیف (ریال)', 'مالیات و هزینه‌ها (ریال)', 'مبلغ کل (ریال)', 'مسترد (ریال)', 'وضعیت'];
      rows = list.map((o) => {
        const buyer = o.buyer as unknown as BuyerSnapshot;
        return [orderNumber(o.seq), o.invoice ? invoiceNumber(o.invoice.seq) : '', jalaliStamp(o.createdAt), jalaliStamp(o.paidAt), names.get(o.companyId) ?? buyer.companyName, buyer.nationalId ?? '', o.title, o.discountCode ?? '', num(o.baseIrr), num(o.discountIrr), num(o.chargesIrr), num(o.totalIrr), num(o.refundedIrr), ORDER_STATUS_LABELS[o.status as OrderStatus] ?? o.status];
      });
    } else if (query.kind === 'payments') {
      const list = await this.prisma.client.paymentTransaction.findMany({ where: { createdAt: during, order: scope }, orderBy: { createdAt: 'asc' }, take, include: { order: { select: { seq: true, title: true, companyId: true, buyer: true } } } });
      this.cap(list.length);
      const names = await this.companies.names([...new Set(list.map((p) => p.order.companyId))]);
      header = ['شماره سفارش', 'شرکت', 'عنوان', 'درگاه', 'مبلغ (ریال)', 'وضعیت', 'کد پیگیری بانک', 'پرداخت تکراری', 'مسترد (ریال)', 'تاریخ شروع', 'تاریخ تأیید'];
      rows = list.map((p) => [orderNumber(p.order.seq), names.get(p.order.companyId) ?? (p.order.buyer as unknown as BuyerSnapshot).companyName, p.order.title, GATEWAY_PROVIDER_LABELS[p.provider as GatewayProvider] ?? p.provider, num(p.amountIrr), PAYMENT_STATUS_LABELS[p.status as PaymentStatus] ?? p.status, p.referenceId ?? '', p.duplicate ? 'بله' : 'خیر', num(p.refundedIrr), jalaliStamp(p.createdAt), jalaliStamp(p.verifiedAt)]);
    } else {
      const list = await this.prisma.client.refund.findMany({ where: { createdAt: during, order: scope }, orderBy: { seq: 'asc' }, take, include: { order: { select: { seq: true, title: true, companyId: true, buyer: true } }, payment: { select: { duplicate: true, referenceId: true } } } });
      this.cap(list.length);
      const [names, people] = await Promise.all([this.companies.names([...new Set(list.map((x) => x.order.companyId))]), this.users.basics([...new Set(list.map((x) => x.createdById))])]);
      header = ['شماره استرداد', 'شماره سفارش', 'شرکت', 'عنوان', 'مبلغ (ریال)', 'وضعیت', 'دلیل', 'کد پیگیری استرداد', 'کد پیگیری پرداخت', 'پرداخت تکراری', 'ثبت‌کننده', 'تاریخ'];
      rows = list.map((x) => [refundNumber(x.seq), orderNumber(x.order.seq), names.get(x.order.companyId) ?? (x.order.buyer as unknown as BuyerSnapshot).companyName, x.order.title, num(x.amountIrr), REFUND_STATUS_LABELS[x.status as RefundStatus] ?? x.status, x.reason, x.referenceId ?? '', x.payment.referenceId ?? '', x.payment.duplicate ? 'بله' : 'خیر', people.get(x.createdById)?.fullName ?? '', jalaliStamp(x.createdAt)]);
    }

    await this.audit.record({
      actorId: actor.id,
      action: 'finance.exported',
      entityType: 'finance_export',
      ip: actor.ip,
      data: { kind: query.kind, from: r.from, to: r.to, course: query.course || null, company: query.company || null, rows: rows.length },
    });
    return { filename: `radar-${query.kind}-${r.from}_${r.to}.csv`, body: toCsv(header, rows), rows: rows.length };
  }

  private cap(n: number) {
    if (n > FINANCE_EXPORT_MAX_ROWS) throw new BadRequestException({ message: `بیش از ${FINANCE_EXPORT_MAX_ROWS.toLocaleString('fa-IR')} ردیف در این بازه است؛ بازه را کوتاه‌تر کنید.` });
  }
}
