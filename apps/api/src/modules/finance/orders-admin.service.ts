import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  invoiceNumber,
  orderNumber,
  refundNumber,
  type AdminOrderQuery,
  type AdminOrderView,
  type AdminOrdersPage,
  type AdminPaymentQuery,
  type AdminPaymentsPage,
  type GatewayProvider,
  type OrderStatus,
  type PaymentStatus,
  type RefundStatus,
} from '@radar/contracts';
import type { Prisma } from '@radar/db';
import { DomainEvents } from '../../core/events.js';
import { PrismaService } from '../../core/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CompaniesService } from '../companies/companies.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import type { Actor } from './finance-admin.service.js';
import { ORDER_INCLUDE, OPEN_PAYMENTS, OrdersService, type OrderWith } from './orders.service.js';

const PAGE = 20;
const num = (v: bigint) => Number(v);
const PAID: OrderStatus[] = ['paid', 'partially_refunded', 'refunded'];

/** «RD-000123», «۱۲۳» or «123» → 123. */
function seqOf(q: string): number | null {
  const m = q.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).match(/^(?:RD-|INV-|PF-)?0*(\d{1,9})$/i);
  return m ? Number(m[1]) : null;
}

/**
 * Finance › orders, transactions and refunds (7.1c, P-58; Finance §7, §9; Admin §8.2). Reading needs finance.view;
 * a refund needs the sensitive finance.refund and goes back through the gateway that took the money.
 */
@Injectable()
export class OrdersAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly orders: OrdersService,
    private readonly companies: CompaniesService,
    private readonly users: UserDirectoryService,
    private readonly events: DomainEvents,
  ) {}

  private search(q: string): Prisma.OrderWhereInput | undefined {
    if (!q) return undefined;
    const seq = seqOf(q);
    return { OR: [...(seq ? [{ seq }, { invoice: { seq } }] : []), { title: { contains: q, mode: 'insensitive' as const } }, { buyer: { path: ['companyName'], string_contains: q } }] };
  }

  async list(query: AdminOrderQuery): Promise<AdminOrdersPage> {
    const status: Prisma.OrderWhereInput =
      query.status === 'all' ? {} : query.status === 'refunds' ? { status: { in: ['partially_refunded', 'refunded'] } } : query.status === 'closed' ? { status: { in: ['cancelled', 'expired'] } } : query.status === 'paid' ? { status: 'paid' } : { status: 'awaiting_payment' };
    const scope: Prisma.OrderWhereInput = query.company ? { companyId: query.company } : {};
    const where: Prisma.OrderWhereInput = { AND: [status, scope, this.search(query.q) ?? {}] };
    const [rows, total, paid, refunded, awaiting, company] = await Promise.all([
      this.prisma.client.order.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (query.page - 1) * PAGE, take: PAGE, include: { invoice: true } }),
      this.prisma.client.order.count({ where }),
      this.prisma.client.order.aggregate({ where: { ...scope, status: { in: PAID } }, _sum: { totalIrr: true } }),
      this.prisma.client.order.aggregate({ where: scope, _sum: { refundedIrr: true } }),
      this.prisma.client.order.count({ where: { ...scope, status: 'awaiting_payment' } }),
      query.company ? this.companies.names([query.company]) : Promise.resolve(new Map<string, string>()),
    ]);
    const names = await this.companies.names([...new Set(rows.map((r) => r.companyId))]);
    return {
      items: rows.map((o) => ({
        id: o.id,
        number: orderNumber(o.seq),
        title: o.title,
        totalIrr: num(o.totalIrr),
        status: o.status as OrderStatus,
        createdAt: o.createdAt.toISOString(),
        paidAt: o.paidAt?.toISOString() ?? null,
        invoiceNumber: o.invoice ? invoiceNumber(o.invoice.seq) : null,
        companyId: o.companyId,
        companyName: names.get(o.companyId) ?? (o.buyer as { companyName?: string }).companyName ?? 'شرکت',
        refundedIrr: num(o.refundedIrr),
      })),
      total,
      page: query.page,
      pageSize: PAGE,
      company: query.company ? { id: query.company, name: company.get(query.company) ?? 'شرکت' } : null,
      totals: { paidIrr: num(paid._sum.totalIrr ?? 0n), refundedIrr: num(refunded._sum.refundedIrr ?? 0n), awaiting },
    };
  }

  private async load(id: string): Promise<OrderWith> {
    const o = await this.prisma.client.order.findUnique({ where: { id }, include: ORDER_INCLUDE });
    if (!o) throw new NotFoundException({ message: 'سفارش پیدا نشد.' });
    return o;
  }

  async detail(id: string, canRefund: boolean): Promise<AdminOrderView> {
    const o = await this.load(id);
    const [base, names, entitlement] = await Promise.all([
      this.orders.base(o),
      this.users.basics([...new Set(o.refunds.map((r) => r.createdById))]),
      this.prisma.client.entitlement.findUnique({ where: { orderId: o.id } }),
    ]);
    return {
      ...base,
      companyId: o.companyId,
      payments: o.payments.map((p) => {
        const succeeded = p.status === 'succeeded';
        return {
          ...this.orders.paymentView(p),
          authority: p.authority,
          duplicate: p.duplicate,
          refundedIrr: num(p.refundedIrr),
          refundableIrr: succeeded ? num(p.amountIrr - p.refundedIrr) : 0,
        };
      }),
      refunds: o.refunds.map((r) => ({
        id: r.id,
        number: refundNumber(r.seq),
        paymentId: r.paymentId,
        amountIrr: num(r.amountIrr),
        status: r.status as RefundStatus,
        reason: r.reason,
        referenceId: r.referenceId,
        message: r.message,
        createdAt: r.createdAt.toISOString(),
        createdByName: names.get(r.createdById)?.fullName ?? 'مدیر',
      })),
      refundedIrr: num(o.refundedIrr),
      accessRevoked: !!entitlement?.revokedAt,
      canRefund: canRefund && o.payments.some((p) => p.status === 'succeeded' && p.amountIrr > p.refundedIrr),
    };
  }

  /**
   * Refund (part of) one successful payment through its own gateway (Finance §7). The amount is reserved on the
   * payment first (so two clicks or two admins can never refund more than was paid), then the gateway is asked;
   * a failed gateway answer releases it. A full refund of the order takes the course access back; a partial one
   * keeps it. Each refund is a numbered record that is never edited.
   */
  async refund(actor: Actor, orderId: string, paymentId: string, input: { full: boolean; amountToman: number | null; reason: string; idempotencyKey: string; version: number }, canRefund: boolean): Promise<AdminOrderView> {
    const again = await this.prisma.client.refund.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
    if (again) return this.detail(again.orderId, canRefund);
    const o = await this.load(orderId);
    if (o.version !== input.version) throw new ConflictException({ message: 'این سفارش در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.' });
    const p = o.payments.find((x) => x.id === paymentId);
    if (!p) throw new NotFoundException({ message: 'این پرداخت پیدا نشد.' });
    if (p.status !== 'succeeded') throw new BadRequestException({ message: 'فقط پرداخت موفق مسترد می‌شود.' });
    const left = p.amountIrr - p.refundedIrr;
    const amount = input.full ? left : BigInt(input.amountToman ?? 0) * 10n;
    if (left <= 0n) throw new BadRequestException({ message: 'تمام مبلغ این پرداخت قبلاً مسترد شده است.' });
    if (amount <= 0n || amount > left) throw new BadRequestException({ message: 'مبلغ استرداد بیشتر از مانده‌ی قابل استرداد است.', fields: { amountToman: `حداکثر ${Math.floor(num(left) / 10).toLocaleString('fa-IR')} تومان.` } });
    const gateway = this.orders.gateway(p.provider);
    if (!gateway || !p.authority) throw new BadRequestException({ message: 'درگاه این پرداخت در دسترس نیست؛ استرداد ممکن نیست.' });

    // Reserve the amount on the payment (optimistic: only if nobody changed it meanwhile).
    const refund = await this.prisma.client.$transaction(async (db) => {
      const n = await db.paymentTransaction.updateMany({ where: { id: p.id, refundedIrr: p.refundedIrr }, data: { refundedIrr: { increment: amount } } });
      if (!n.count) throw new ConflictException({ message: 'استرداد دیگری همین حالا ثبت شد. صفحه را دوباره باز کنید.' });
      return db.refund.create({ data: { orderId: o.id, paymentId: p.id, amountIrr: amount, reason: input.reason, idempotencyKey: input.idempotencyKey, createdById: actor.id } });
    });
    const r = await gateway.refund({ authority: p.authority, amountIrr: amount, refundId: refund.id });
    let revoked = false;
    let status: OrderStatus = o.status as OrderStatus;
    await this.prisma.client.$transaction(async (db) => {
      if (r.status === 'failed') {
        await db.refund.update({ where: { id: refund.id }, data: { status: 'failed', message: r.message } });
        await db.paymentTransaction.update({ where: { id: p.id }, data: { refundedIrr: { decrement: amount } } });
        return;
      }
      await db.refund.update({ where: { id: refund.id }, data: { status: 'succeeded', referenceId: r.referenceId, message: r.message } });
      const order = await db.order.update({ where: { id: o.id }, data: { refundedIrr: { increment: amount } } });
      // The order's own status follows refunds of the payment that paid it, not of duplicate payments.
      if (!p.duplicate && PAID.includes(order.status as OrderStatus)) {
        const main = await db.refund.aggregate({ where: { orderId: o.id, status: 'succeeded', payment: { duplicate: false } }, _sum: { amountIrr: true } });
        const full = (main._sum.amountIrr ?? 0n) >= order.totalIrr;
        status = full ? 'refunded' : 'partially_refunded';
        await db.order.update({ where: { id: o.id }, data: { status, version: { increment: 1 } } });
        if (full) revoked = (await db.entitlement.updateMany({ where: { orderId: o.id, revokedAt: null }, data: { revokedAt: new Date() } })).count > 0;
      } else {
        await db.order.update({ where: { id: o.id }, data: { version: { increment: 1 } } });
      }
    });
    await this.audit.record({
      actorId: actor.id,
      action: r.status === 'succeeded' ? 'refund.succeeded' : 'refund.failed',
      entityType: 'order',
      entityId: o.id,
      ip: actor.ip,
      data: { number: orderNumber(o.seq), refund: refundNumber(refund.seq), paymentId: p.id, amount: num(amount), duplicate: p.duplicate, status, accessRevoked: revoked, reason: input.reason },
    });
    if (r.status === 'succeeded') await this.events.publish({ type: 'refund.succeeded', actorId: actor.id, audience: { companyIds: [o.companyId] }, ref: { kind: 'order', id: o.id, companyId: o.companyId }, subject: orderNumber(o.seq) });
    if (r.status === 'failed') throw new BadRequestException({ message: `درگاه استرداد را انجام نداد: ${r.message ?? 'دلیل اعلام نشد.'}` });
    return this.detail(o.id, canRefund);
  }

  async payments(query: AdminPaymentQuery): Promise<AdminPaymentsPage> {
    const status: Prisma.PaymentTransactionWhereInput =
      query.status === 'all'
        ? {}
        : query.status === 'succeeded'
          ? { status: 'succeeded' }
          : query.status === 'open'
            ? { status: { in: OPEN_PAYMENTS } }
            : query.status === 'failed'
              ? { status: { in: ['failed', 'cancelled'] } }
              : query.status === 'duplicate'
                ? { duplicate: true }
                : { refundedIrr: { gt: 0 } };
    const q = query.q;
    const search: Prisma.PaymentTransactionWhereInput = q ? { OR: [{ referenceId: { contains: q } }, { order: this.search(q) }] } : {};
    const where: Prisma.PaymentTransactionWhereInput = { AND: [status, search] };
    const [rows, total, open, duplicate] = await Promise.all([
      this.prisma.client.paymentTransaction.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (query.page - 1) * PAGE, take: PAGE, include: { order: { select: { seq: true, title: true, companyId: true, buyer: true } } } }),
      this.prisma.client.paymentTransaction.count({ where }),
      this.prisma.client.paymentTransaction.count({ where: { status: { in: OPEN_PAYMENTS } } }),
      this.prisma.client.paymentTransaction.count({ where: { duplicate: true, status: 'succeeded' } }),
    ]);
    const names = await this.companies.names([...new Set(rows.map((r) => r.order.companyId))]);
    return {
      items: rows.map((p) => ({
        id: p.id,
        orderId: p.orderId,
        orderNumber: orderNumber(p.order.seq),
        companyName: names.get(p.order.companyId) ?? (p.order.buyer as { companyName?: string }).companyName ?? 'شرکت',
        title: p.order.title,
        provider: p.provider as GatewayProvider,
        amountIrr: num(p.amountIrr),
        status: p.status as PaymentStatus,
        referenceId: p.referenceId,
        duplicate: p.duplicate,
        refundedIrr: num(p.refundedIrr),
        createdAt: p.createdAt.toISOString(),
        verifiedAt: p.verifiedAt?.toISOString() ?? null,
      })),
      total,
      page: query.page,
      pageSize: PAGE,
      counts: { open, duplicate },
    };
  }

  /** Finance asks the gateway again about an attempt whose result is not known (same as the company's button). */
  async recheck(orderId: string, paymentId: string, canRefund: boolean): Promise<AdminOrderView> {
    const o = await this.load(orderId);
    const p = o.payments.find((x) => x.id === paymentId);
    if (!p || !p.authority) throw new NotFoundException({ message: 'این پرداخت پیدا نشد.' });
    await this.orders.finalize(p.provider as GatewayProvider, p.authority);
    return this.detail(orderId, canRefund);
  }
}
