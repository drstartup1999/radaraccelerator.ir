import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  CHARGE_BASE_LABELS,
  CURRENCY,
  DISCOUNT_AUDIENCE_LABELS,
  GATEWAY_PROVIDER_LABELS,
  OFFERING_STATUS_LABELS,
  discountState,
  formatPercent,
  tehranYmd,
  type AdminDiscountsView,
  type Charge,
  type DiscountAudience,
  type DiscountCodeData,
  type DiscountCodeRow,
  type DiscountKind,
  type FinanceOverview,
  type FinancePricingView,
  type FinanceSettingsHistoryRow,
  type FinanceSettingsView,
  type GatewayProvider,
  type GatewaySetting,
  type OfferingRow,
  type OfferingStatus,
  type SettingStamp,
} from '@radar/contracts';
import type { DiscountCode, Prisma } from '@radar/db';
import { APP_CONFIG, type AppConfig } from '../../core/config.js';
import { PrismaService } from '../../core/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CompaniesService } from '../companies/companies.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { LearningService } from '../learning/learning.service.js';
import { ProgramsService } from '../programs/programs.module.js';

export interface Actor {
  id: string;
  ip: string | null;
}

const DEFAULT_GATEWAY: GatewaySetting = { enabled: false, provider: 'test', merchantId: '' };
const num = (v: bigint | null) => (v === null ? null : Number(v));
const irr = (toman: number | null) => (toman === null ? null : BigInt(toman) * 10n);
const ymd = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
const day = (s: string | null) => (s ? new Date(`${s}T00:00:00Z`) : null);
const toman = (v: bigint | number | null) => (v === null ? 'بدون قیمت' : `${Math.round(Number(v) / 10).toLocaleString('fa-IR')} تومان`);

/**
 * The finance core's administration (7.1a, P-56): course prices, tax/charge and gateway settings, discount codes.
 * Other modules are reached only through their public services (courses, programs, companies, names).
 */
@Injectable()
export class FinanceAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly learning: LearningService,
    private readonly programs: ProgramsService,
    private readonly companies: CompaniesService,
    private readonly users: UserDirectoryService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  private async names(ids: string[]) {
    const m = await this.users.basics(ids);
    return (id: string) => m.get(id)?.fullName ?? 'کاربر';
  }

  // ─── Overview ──────────────────────────────────────────────────────────────

  async overview(flags: { canManage: boolean; canConfigure: boolean }): Promise<FinanceOverview> {
    const [offerings, codes, charges, gateway] = await Promise.all([
      this.prisma.client.offering.findMany({ where: { kind: 'course' }, select: { status: true, priceIrr: true } }),
      this.prisma.client.discountCode.findMany({ where: { active: true }, select: { id: true, active: true, validFrom: true, validTo: true, maxUses: true } }),
      this.charges(),
      this.gateway(),
    ]);
    const today = tehranYmd(new Date());
    const used = await this.usage(codes.map((c) => c.id));
    return {
      coursesOnSale: offerings.filter((o) => o.status === 'on_sale').length,
      coursesPriced: offerings.filter((o) => o.priceIrr !== null).length,
      activeCodes: codes.filter((c) => discountState({ active: c.active, validFrom: ymd(c.validFrom), validTo: ymd(c.validTo), maxUses: c.maxUses, used: used.get(c.id) ?? 0 }, today) === 'active').length,
      gateway: { ...gateway.value, testAllowed: this.config.payments.testGatewayAllowed },
      chargesEnabled: charges.value.filter((c) => c.enabled && c.percentBp > 0).length,
      ...flags,
    };
  }

  // ─── Pricing ───────────────────────────────────────────────────────────────

  async pricing(canManage: boolean): Promise<FinancePricingView> {
    const offerings = await this.prisma.client.offering.findMany({ where: { kind: 'course' }, include: { changes: { orderBy: { createdAt: 'desc' }, take: 5 } } });
    const byCourse = new Map(offerings.map((o) => [o.courseId!, o]));
    const [courses, programs] = await Promise.all([this.learning.courseRefs([...byCourse.keys()]), this.programs.prices()]);
    const name = await this.names(offerings.flatMap((o) => o.changes.map((c) => c.byId)));
    const rows: OfferingRow[] = courses.map((c) => {
      const o = byCourse.get(c.id);
      return {
        courseId: c.id,
        courseTitle: c.title,
        courseStatus: c.status,
        priceIrr: o ? num(o.priceIrr) : null,
        status: (o?.status ?? 'draft') as OfferingStatus,
        currency: CURRENCY,
        version: o?.version ?? 0,
        updatedAt: o?.updatedAt.toISOString() ?? null,
        history: (o?.changes ?? []).map((h) => ({ priceIrr: num(h.priceIrr), status: h.status as OfferingStatus, byName: name(h.byId), at: h.createdAt.toISOString() })),
      };
    });
    return { canManage, courses: rows, programs };
  }

  async savePrice(actor: Actor, courseId: string, input: { priceToman: number | null; status: OfferingStatus; version: number }): Promise<FinancePricingView> {
    const course = await this.learning.courseStatusOf(courseId);
    if (!course) throw new NotFoundException({ message: 'دوره پیدا نشد.' });
    if (input.status === 'on_sale' && course.status !== 'published') {
      throw new BadRequestException({ message: 'فقط دوره‌ی منتشرشده را می‌توان فروخت. اول دوره را در مرکز آموزش منتشر کنید.', fields: { status: 'دوره هنوز منتشر نشده است.' } });
    }
    const priceIrr = irr(input.priceToman);
    const before = await this.prisma.client.offering.findUnique({ where: { courseId } });
    if ((before?.version ?? 0) !== input.version) throw new ConflictException({ message: 'قیمت این دوره را کس دیگری هم‌زمان تغییر داده است. صفحه را دوباره باز کنید.' });
    if (before && before.priceIrr === priceIrr && before.status === input.status) return this.pricing(true);
    await this.prisma.client.$transaction(async (tx) => {
      let offeringId = before?.id;
      if (before) {
        const n = await tx.offering.updateMany({ where: { id: before.id, version: before.version }, data: { priceIrr, status: input.status, version: { increment: 1 } } });
        if (!n.count) throw new ConflictException({ message: 'قیمت این دوره را کس دیگری هم‌زمان تغییر داده است. صفحه را دوباره باز کنید.' });
      } else {
        offeringId = (await tx.offering.create({ data: { kind: 'course', courseId, priceIrr, status: input.status } })).id;
      }
      await tx.offeringChange.create({ data: { offeringId: offeringId!, priceIrr, status: input.status, byId: actor.id } });
    });
    await this.audit.record({
      actorId: actor.id,
      action: before ? 'offering.updated' : 'offering.created',
      entityType: 'course',
      entityId: courseId,
      ip: actor.ip,
      data: { course: course.title, before: before ? { price: toman(before.priceIrr), status: OFFERING_STATUS_LABELS[before.status as OfferingStatus] } : null, after: { price: toman(priceIrr), status: OFFERING_STATUS_LABELS[input.status] } },
    });
    return this.pricing(true);
  }

  // ─── Settings (charges and gateway) ────────────────────────────────────────

  private async latest(kind: 'charges' | 'gateway') {
    const [row, count] = await Promise.all([
      this.prisma.client.financeSetting.findFirst({ where: { kind }, orderBy: { createdAt: 'desc' } }),
      this.prisma.client.financeSetting.count({ where: { kind } }),
    ]);
    return { row, count };
  }

  /** Tax and additional charges in force (empty = none). Order calculations read this and snapshot it. */
  async charges(): Promise<{ value: Charge[]; row: { createdAt: Date; byId: string } | null; count: number }> {
    const { row, count } = await this.latest('charges');
    return { value: row ? (row.data as unknown as Charge[]) : [], row, count };
  }

  async gateway(): Promise<{ value: GatewaySetting; row: { createdAt: Date; byId: string } | null; count: number }> {
    const { row, count } = await this.latest('gateway');
    return { value: row ? { ...DEFAULT_GATEWAY, ...(row.data as unknown as GatewaySetting) } : DEFAULT_GATEWAY, row, count };
  }

  private stamp(s: { row: { createdAt: Date; byId: string } | null; count: number }, name: (id: string) => string): SettingStamp {
    return { version: s.count, updatedAt: s.row?.createdAt.toISOString() ?? null, byName: s.row ? name(s.row.byId) : null };
  }

  async settings(canConfigure: boolean): Promise<FinanceSettingsView> {
    const [charges, gateway, history] = await Promise.all([
      this.charges(),
      this.gateway(),
      this.prisma.client.financeSetting.findMany({ orderBy: { createdAt: 'desc' }, take: 12 }),
    ]);
    const name = await this.names(history.map((h) => h.byId));
    const rows: FinanceSettingsHistoryRow[] = history.map((h) => ({ kind: h.kind as 'charges' | 'gateway', summary: h.kind === 'charges' ? chargesSummary(h.data as unknown as Charge[]) : gatewaySummary(h.data as unknown as GatewaySetting), byName: name(h.byId), at: h.createdAt.toISOString() }));
    return {
      canConfigure,
      charges: { ...this.stamp(charges, name), items: charges.value },
      gateway: { ...this.stamp(gateway, name), ...gateway.value, testAllowed: this.config.payments.testGatewayAllowed, credentialsReady: gateway.value.provider === 'test' },
      history: rows,
    };
  }

  async saveCharges(actor: Actor, input: { charges: { label: string; percent: number | null; base: Charge['base']; enabled: boolean }[]; version: number }): Promise<FinanceSettingsView> {
    const current = await this.charges();
    if (current.count !== input.version) throw new ConflictException({ message: 'تنظیمات مالیات را کس دیگری هم‌زمان تغییر داده است. صفحه را دوباره باز کنید.' });
    const value: Charge[] = input.charges.map((c) => ({ label: c.label, percentBp: c.percent ?? 0, base: c.base, enabled: c.enabled }));
    await this.prisma.client.financeSetting.create({ data: { kind: 'charges', data: value as unknown as Prisma.InputJsonValue, byId: actor.id } });
    await this.audit.record({ actorId: actor.id, action: 'finance.charges_updated', entityType: 'finance_setting',  ip: actor.ip, data: { before: chargesSummary(current.value), after: chargesSummary(value) } });
    return this.settings(true);
  }

  async saveGateway(actor: Actor, input: { enabled: boolean; provider: GatewayProvider; merchantId: string; version: number }): Promise<FinanceSettingsView> {
    const current = await this.gateway();
    if (current.count !== input.version) throw new ConflictException({ message: 'تنظیمات درگاه را کس دیگری هم‌زمان تغییر داده است. صفحه را دوباره باز کنید.' });
    if (input.enabled && input.provider === 'test' && !this.config.payments.testGatewayAllowed) {
      throw new BadRequestException({ message: 'درگاه آزمایشی روی سرور اصلی فعال نمی‌شود؛ پول واقعی جابه‌جا نمی‌کند.', fields: { provider: 'روی سرور اصلی درگاه واقعی لازم است.' } });
    }
    const value: GatewaySetting = { enabled: input.enabled, provider: input.provider, merchantId: input.merchantId };
    await this.prisma.client.financeSetting.create({ data: { kind: 'gateway', data: value as unknown as Prisma.InputJsonValue, byId: actor.id } });
    await this.audit.record({ actorId: actor.id, action: 'finance.gateway_updated', entityType: 'finance_setting',  ip: actor.ip, data: { before: gatewaySummary(current.value), after: gatewaySummary(value) } });
    return this.settings(true);
  }

  // ─── Discount codes ────────────────────────────────────────────────────────

  async discounts(canManage: boolean): Promise<AdminDiscountsView> {
    const [codes, offerings, companies] = await Promise.all([
      this.prisma.client.discountCode.findMany({ orderBy: { createdAt: 'desc' } }),
      this.prisma.client.offering.findMany({ where: { kind: 'course', priceIrr: { not: null } }, select: { courseId: true } }),
      this.companies.directory(),
    ]);
    const courseIds = [...new Set([...offerings.map((o) => o.courseId!), ...codes.flatMap((c) => c.courseIds)])];
    const titles = new Map((await this.learning.courseRefs(courseIds)).map((c) => [c.id, c.title]));
    const companyNames = new Map(companies.map((c) => [c.id, c.name]));
    const today = tehranYmd(new Date());
    const used = await this.usage(codes.map((c) => c.id));
    return {
      canManage,
      codes: codes.map((c) => this.row(c, titles, companyNames, today, used.get(c.id) ?? 0)),
      courses: offerings.map((o) => ({ courseId: o.courseId!, title: titles.get(o.courseId!) ?? 'دوره' })),
      companies,
    };
  }

  /** Paid orders per code (usage, Finance §6). */
  private async usage(ids: string[]): Promise<Map<string, number>> {
    if (!ids.length) return new Map();
    const rows = await this.prisma.client.order.groupBy({ by: ['discountCodeId'], where: { discountCodeId: { in: ids }, status: { in: ['paid', 'partially_refunded', 'refunded'] } }, _count: { _all: true } });
    return new Map(rows.map((r) => [r.discountCodeId!, r._count._all]));
  }

  private row(c: DiscountCode, titles: Map<string, string>, companies: Map<string, string>, today: string, used = 0): DiscountCodeRow {
    const base = { active: c.active, validFrom: ymd(c.validFrom), validTo: ymd(c.validTo), maxUses: c.maxUses, used };
    return {
      id: c.id,
      code: c.code,
      description: c.description,
      kind: c.kind as DiscountKind,
      percentBp: c.percentBp,
      amountIrr: num(c.amountIrr),
      maxDiscountIrr: num(c.maxDiscountIrr),
      ...base,
      oncePerCompany: c.oncePerCompany,
      audience: c.audience as DiscountAudience,
      company: c.companyId ? { id: c.companyId, name: companies.get(c.companyId) ?? 'شرکت' } : null,
      offerings: c.courseIds.map((id) => ({ courseId: id, title: titles.get(id) ?? 'دوره' })),
      state: discountState(base, today),
      version: c.version,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    };
  }

  private async checkTargets(input: DiscountCodeData) {
    if (input.companyId && !(await this.companies.names([input.companyId])).size) throw new BadRequestException({ message: 'شرکت پیدا نشد.', fields: { companyId: 'شرکت پیدا نشد.' } });
    if (input.offeringIds.length) {
      const priced = await this.prisma.client.offering.count({ where: { courseId: { in: input.offeringIds }, priceIrr: { not: null } } });
      if (priced !== new Set(input.offeringIds).size) throw new BadRequestException({ message: 'فقط دوره‌های قیمت‌دار را می‌توان انتخاب کرد.', fields: { offeringIds: 'یکی از دوره‌ها قیمت ندارد.' } });
    }
  }

  private data(input: DiscountCodeData) {
    return {
      code: input.code,
      description: input.description,
      kind: input.kind,
      percentBp: input.percent,
      amountIrr: irr(input.amountToman),
      maxDiscountIrr: irr(input.maxDiscountToman),
      validFrom: day(input.validFrom),
      validTo: day(input.validTo),
      maxUses: input.maxUses,
      oncePerCompany: input.oncePerCompany,
      audience: input.audience,
      companyId: input.companyId,
      courseIds: [...new Set(input.offeringIds)],
      active: input.active,
    };
  }

  private async uniqueCode(code: string, except?: string) {
    const other = await this.prisma.client.discountCode.findUnique({ where: { code }, select: { id: true } });
    if (other && other.id !== except) throw new ConflictException({ message: 'این کد قبلاً ساخته شده است.', fields: { code: 'کد تکراری است.' } });
  }

  async createDiscount(actor: Actor, input: DiscountCodeData): Promise<DiscountCodeRow> {
    await this.uniqueCode(input.code);
    await this.checkTargets(input);
    const c = await this.prisma.client.discountCode.create({ data: { ...this.data(input), createdById: actor.id } });
    await this.audit.record({ actorId: actor.id, action: 'discount_code.created', entityType: 'discount_code', entityId: c.id, ip: actor.ip, data: { code: c.code, ...describe(c) } });
    return this.one(c.id);
  }

  async updateDiscount(actor: Actor, id: string, input: DiscountCodeData): Promise<DiscountCodeRow> {
    const before = await this.prisma.client.discountCode.findUnique({ where: { id } });
    if (!before) throw new NotFoundException({ message: 'کد تخفیف پیدا نشد.' });
    if (before.version !== input.version) throw new ConflictException({ message: 'این کد را کس دیگری هم‌زمان تغییر داده است. صفحه را دوباره باز کنید.' });
    await this.uniqueCode(input.code, id);
    await this.checkTargets(input);
    const n = await this.prisma.client.discountCode.updateMany({ where: { id, version: before.version }, data: { ...this.data(input), version: { increment: 1 } } });
    if (!n.count) throw new ConflictException({ message: 'این کد را کس دیگری هم‌زمان تغییر داده است. صفحه را دوباره باز کنید.' });
    const after = (await this.prisma.client.discountCode.findUnique({ where: { id } }))!;
    const action = before.active !== after.active ? (after.active ? 'discount_code.activated' : 'discount_code.deactivated') : 'discount_code.updated';
    await this.audit.record({ actorId: actor.id, action, entityType: 'discount_code', entityId: id, ip: actor.ip, data: { code: after.code, before: describe(before), after: describe(after) } });
    return this.one(id);
  }

  async one(id: string): Promise<DiscountCodeRow> {
    const c = await this.prisma.client.discountCode.findUnique({ where: { id } });
    if (!c) throw new NotFoundException({ message: 'کد تخفیف پیدا نشد.' });
    const titles = new Map((await this.learning.courseRefs(c.courseIds)).map((x) => [x.id, x.title]));
    const companies = c.companyId ? await this.companies.names([c.companyId]) : new Map<string, string>();
    return this.row(c, titles, companies, tehranYmd(new Date()), (await this.usage([c.id])).get(c.id) ?? 0);
  }
}

function chargesSummary(cs: Charge[]): string {
  const on = cs.filter((c) => c.enabled && c.percentBp > 0);
  if (!on.length) return 'بدون مالیات و هزینه‌ی اضافی';
  return on.map((c) => `${c.label} ${formatPercent(c.percentBp)} ${CHARGE_BASE_LABELS[c.base]}`).join('، ');
}

function gatewaySummary(g: GatewaySetting): string {
  return `${GATEWAY_PROVIDER_LABELS[g.provider] ?? g.provider}، ${g.enabled ? 'پرداخت آنلاین فعال' : 'پرداخت آنلاین غیرفعال'}`;
}

function describe(c: DiscountCode) {
  return {
    kind: c.kind,
    value: c.kind === 'percent' ? formatPercent(c.percentBp ?? 0) : toman(c.amountIrr),
    cap: c.maxDiscountIrr === null ? null : toman(c.maxDiscountIrr),
    validFrom: ymd(c.validFrom),
    validTo: ymd(c.validTo),
    maxUses: c.maxUses,
    oncePerCompany: c.oncePerCompany,
    audience: DISCOUNT_AUDIENCE_LABELS[c.audience as DiscountAudience] ?? c.audience,
    companyId: c.companyId,
    courseIds: c.courseIds,
    active: c.active,
  };
}
