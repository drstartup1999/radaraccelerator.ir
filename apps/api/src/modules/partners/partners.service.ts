import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, type OnModuleInit } from '@nestjs/common';
import {
  DEFAULT_PARTNER_CATEGORIES,
  PARTNER_LIMITS,
  type AdminPartnerRow,
  type AdminPartnersView,
  type AdminPartnerView,
  type CompanyPartnersView,
  type PartnerCard,
  type PartnerCategoryView,
  type PartnerInput,
  type PartnerRequestKind,
  type PartnerRequestRow,
  type PartnerRequestStatus,
  type PartnerRequestView,
  type PartnerStatus,
  type PartnerView,
} from '@radar/contracts';
import type { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { AccessService } from '../access/access.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CompaniesService } from '../companies/companies.service.js';
import { FilesService, PARTNERS_OWNER } from '../files/files.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { ProgramsService } from '../programs/programs.module.js';

export type Actor = { id: string; ip: string | null };
type Partner = Prisma.PartnerGetPayload<object>;
type RequestRow = Prisma.PartnerRequestGetPayload<{ include: { partner: { select: { id: true; name: true } } } }>;

/**
 * Who is looking (P-50):
 * - company: participants browse published partners of their program and send requests; applicants and
 *   graduates see only their own earlier requests (Company §13.5 D: «accepted companies»).
 * - admin: companies.view reads everything; companies.manage edits partners, categories and handles requests.
 */
export type CompanyViewer = { userId: string; companyId: string; companyName: string; programId: string | null; enrollmentId: string | null; browse: boolean };

const NOT_FOUND = 'این شریک پیدا نشد یا برای برنامه‌ی شما منتشر نشده است.';
const REQUEST_NOT_FOUND = 'این درخواست پیدا نشد یا به آن دسترسی ندارید.';
const OPEN: PartnerRequestStatus[] = ['submitted', 'in_progress'];
const norm = (s: string) => s.trim().toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c/g, ' ');

/** Public service of the partners module (Company §13.5 «Partner Directory»; Admin §6). */
@Injectable()
export class PartnersService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly programs: ProgramsService,
    private readonly companies: CompaniesService,
    private readonly users: UserDirectoryService,
    private readonly files: FilesService,
    private readonly audit: AuditService,
  ) {}

  /** Starting categories from the spec, created once; afterwards they belong to the admins. */
  async onModuleInit() {
    if (await this.prisma.client.partnerCategory.count()) return;
    await this.prisma.client.partnerCategory.createMany({ data: DEFAULT_PARTNER_CATEGORIES.map((name, i) => ({ name, sortOrder: i })) });
  }

  // ─── Viewers ───────────────────────────────────────────────────────────────

  async companyViewer(userId: string): Promise<CompanyViewer> {
    const [{ enrollment }, nav, companies] = await Promise.all([this.access.context(userId, 'company'), this.access.navigation(userId, 'company'), this.companies.membershipsFor([userId])]);
    const company = companies.get(userId);
    if (!company) throw new ForbiddenException('شما عضو هیچ شرکتی نیستید.');
    const state = nav.items.find((i) => i.key === 'company.communication')?.state;
    const participation = state === 'active' ? await this.companies.participation(company.id, enrollment ? [enrollment.programId] : undefined) : null;
    const browse = !!participation && !participation.graduated;
    return { userId, companyId: company.id, companyName: company.name, programId: participation?.programId ?? enrollment?.programId ?? null, enrollmentId: participation?.enrollmentId ?? null, browse };
  }

  // ─── Categories ────────────────────────────────────────────────────────────

  private async categoryMap(includeArchived = true) {
    const rows = await this.prisma.client.partnerCategory.findMany({ where: includeArchived ? {} : { archived: false }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
    return { rows, byId: new Map(rows.map((c) => [c.id, c])) };
  }

  async categories(): Promise<PartnerCategoryView[]> {
    const [{ rows }, partners] = await Promise.all([this.categoryMap(), this.prisma.client.partner.findMany({ where: { status: { not: 'archived' } }, select: { categoryIds: true } })]);
    const count = (id: string) => partners.filter((p) => p.categoryIds.includes(id)).length;
    return rows.map((c) => ({ id: c.id, name: c.name, archived: c.archived, partners: count(c.id) }));
  }

  async createCategory(actor: Actor, name: string): Promise<PartnerCategoryView[]> {
    if ((await this.prisma.client.partnerCategory.count()) >= PARTNER_LIMITS.categoriesTotal) throw new BadRequestException(`حداکثر ${PARTNER_LIMITS.categoriesTotal.toLocaleString('fa-IR')} دسته.`);
    await this.uniqueCategory(name);
    const max = await this.prisma.client.partnerCategory.aggregate({ _max: { sortOrder: true } });
    const c = await this.prisma.client.partnerCategory.create({ data: { name, sortOrder: (max._max.sortOrder ?? 0) + 1 } });
    await this.audit.record({ actorId: actor.id, action: 'partner_category.created', entityType: 'partner_category', entityId: c.id, ip: actor.ip, data: { name } });
    return this.categories();
  }

  async updateCategory(actor: Actor, id: string, input: { name?: string; archived?: boolean }): Promise<PartnerCategoryView[]> {
    const before = await this.prisma.client.partnerCategory.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('این دسته پیدا نشد.');
    if (input.name !== undefined && input.name !== before.name) await this.uniqueCategory(input.name, id);
    await this.prisma.client.partnerCategory.update({ where: { id }, data: { ...(input.name !== undefined ? { name: input.name } : {}), ...(input.archived !== undefined ? { archived: input.archived } : {}) } });
    await this.audit.record({ actorId: actor.id, action: 'partner_category.updated', entityType: 'partner_category', entityId: id, ip: actor.ip, data: { before: { name: before.name, archived: before.archived }, after: input } });
    return this.categories();
  }

  private async uniqueCategory(name: string, except?: string) {
    const all = await this.prisma.client.partnerCategory.findMany({ select: { id: true, name: true } });
    if (all.some((c) => c.id !== except && norm(c.name) === norm(name))) throw new ConflictException({ message: 'دسته‌ای با همین نام هست.', fields: { name: 'دسته‌ای با همین نام هست.' } });
  }

  // ─── Partners (admin) ──────────────────────────────────────────────────────

  private async cards(rows: Partner[]): Promise<PartnerCard[]> {
    const { byId } = await this.categoryMap();
    return rows.map((p) => ({
      id: p.id,
      name: p.name,
      summary: p.summary,
      hasLogo: !!p.logoFileId,
      categories: p.categoryIds.map((c) => byId.get(c)).filter((c): c is NonNullable<typeof c> => !!c && !c.archived).map((c) => ({ id: c.id, name: c.name })),
      countries: p.countries,
      benefits: p.benefits.length > 0,
    }));
  }

  private async view(p: Partner): Promise<PartnerView> {
    const [card] = await this.cards([p]);
    return { ...card!, services: p.services, contactPerson: p.contactPerson, phone: p.phone, email: p.email, website: p.website, channels: p.channels, benefitsText: p.benefits };
  }

  async adminList(userId: string): Promise<AdminPartnersView> {
    const [rows, categories, programs, open, canManage] = await Promise.all([
      this.prisma.client.partner.findMany({ orderBy: [{ status: 'asc' }, { name: 'asc' }] }),
      this.categories(),
      this.programs.options(),
      this.prisma.client.partnerRequest.groupBy({ by: ['partnerId'], where: { status: { in: OPEN } }, _count: { _all: true } }),
      this.access.can(userId, 'companies.manage'),
    ]);
    const titles = new Map(programs.map((p) => [p.id, p.title]));
    const openBy = new Map(open.map((o) => [o.partnerId, o._count._all]));
    const cards = await this.cards(rows);
    const order: Record<string, number> = { published: 0, draft: 1, archived: 2 };
    const partners: AdminPartnerRow[] = rows
      .map((p, i) => ({ ...cards[i]!, status: p.status as PartnerStatus, programs: p.programIds.map((id) => ({ id, name: titles.get(id) ?? '—' })), openRequests: openBy.get(p.id) ?? 0, updatedAt: p.updatedAt.toISOString() }))
      .sort((a, b) => order[a.status]! - order[b.status]! || a.name.localeCompare(b.name, 'fa'));
    return { canManage, partners, categories, programs: programs.map((p) => ({ id: p.id, name: p.title })), openRequests: [...openBy.values()].reduce((a, b) => a + b, 0) };
  }

  async adminDetail(userId: string, id: string): Promise<AdminPartnerView> {
    const p = await this.prisma.client.partner.findUnique({ where: { id } });
    if (!p) throw new NotFoundException('این شریک پیدا نشد.');
    return this.adminView(p, await this.access.can(userId, 'companies.manage'));
  }

  private async adminView(p: Partner, canManage: boolean): Promise<AdminPartnerView> {
    return { ...(await this.view(p)), status: p.status as PartnerStatus, programIds: p.programIds, version: p.version, createdAt: p.createdAt.toISOString(), updatedAt: p.updatedAt.toISOString(), canManage };
  }

  private async check(input: PartnerInput) {
    const { byId } = await this.categoryMap();
    const bad = input.categoryIds.filter((c) => !byId.has(c) || byId.get(c)!.archived);
    if (bad.length) throw new BadRequestException({ message: 'دسته‌ی انتخاب‌شده پیدا نشد یا بایگانی شده است.', fields: { categoryIds: 'دسته‌ی انتخاب‌شده پیدا نشد یا بایگانی شده است.' } });
    if (input.programIds.length) {
      const known = new Set((await this.programs.options()).map((p) => p.id));
      if (input.programIds.some((p) => !known.has(p))) throw new BadRequestException({ message: 'برنامه‌ی انتخاب‌شده پیدا نشد.', fields: { programIds: 'برنامه‌ی انتخاب‌شده پیدا نشد.' } });
    }
    if (input.status === 'published' && !input.phone && !input.email && !input.website) {
      throw new BadRequestException({ message: 'برای انتشار دست‌کم یک راه تماس (تلفن، ایمیل یا وب‌سایت) لازم است.', fields: { phone: 'برای انتشار دست‌کم یک راه تماس لازم است.' } });
    }
  }

  private data(input: PartnerInput) {
    const { version: _v, ...rest } = input;
    return rest;
  }

  async create(actor: Actor, input: PartnerInput): Promise<AdminPartnerView> {
    await this.check(input);
    const p = await this.prisma.client.partner.create({ data: { ...this.data(input), createdById: actor.id } });
    await this.audit.record({ actorId: actor.id, action: 'partner.created', entityType: 'partner', entityId: p.id, ip: actor.ip, data: { name: p.name, status: p.status } });
    return this.adminView(p, true);
  }

  async update(actor: Actor, id: string, input: PartnerInput): Promise<AdminPartnerView> {
    const before = await this.prisma.client.partner.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('این شریک پیدا نشد.');
    await this.check(input);
    const res = await this.prisma.client.partner.updateMany({ where: { id, version: input.version ?? -1 }, data: { ...this.data(input), version: { increment: 1 } } });
    if (!res.count) throw new ConflictException('این شریک در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.');
    const after = (await this.prisma.client.partner.findUnique({ where: { id } }))!;
    const changed = Object.fromEntries(
      (Object.keys(this.data(input)) as (keyof Partner & keyof PartnerInput)[])
        .filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]))
        .map((k) => [k, { before: before[k], after: after[k] }]),
    );
    await this.audit.record({ actorId: actor.id, action: before.status !== after.status ? `partner.${after.status}` : 'partner.updated', entityType: 'partner', entityId: id, ip: actor.ip, data: changed });
    return this.adminView(after, true);
  }

  async setLogo(actor: Actor, id: string, file: { name: string; body: Buffer } | null): Promise<AdminPartnerView> {
    const p = await this.prisma.client.partner.findUnique({ where: { id } });
    if (!p) throw new NotFoundException('این شریک پیدا نشد.');
    const meta = file ? await this.files.store({ owner: PARTNERS_OWNER, purpose: 'partner_logo', name: file.name, body: file.body, kinds: ['image'], maxMb: PARTNER_LIMITS.logoMb, actorId: actor.id }) : null;
    // The previous logo stays in storage; only the pointer moves (nothing is silently overwritten).
    const after = await this.prisma.client.partner.update({ where: { id }, data: { logoFileId: meta?.id ?? null, version: { increment: 1 } } });
    await this.audit.record({ actorId: actor.id, action: meta ? 'partner.logo_set' : 'partner.logo_removed', entityType: 'partner', entityId: id, ip: actor.ip, data: { before: p.logoFileId, after: meta?.id ?? null } });
    return this.adminView(after, true);
  }

  async logo(id: string, viewer?: CompanyViewer) {
    const p = viewer ? await this.visible(viewer, id) : await this.prisma.client.partner.findUnique({ where: { id } });
    if (!p?.logoFileId) throw new NotFoundException('لوگویی ثبت نشده است.');
    return this.files.open(PARTNERS_OWNER, p.logoFileId);
  }

  // ─── Company ───────────────────────────────────────────────────────────────

  private visibleWhere(programId: string): Prisma.PartnerWhereInput {
    return { status: 'published', OR: [{ programIds: { isEmpty: true } }, { programIds: { has: programId } }] };
  }

  private async visible(v: CompanyViewer, id: string): Promise<Partner> {
    if (!v.browse || !v.programId) throw new NotFoundException(NOT_FOUND);
    const p = await this.prisma.client.partner.findFirst({ where: { id, ...this.visibleWhere(v.programId) } });
    if (!p) throw new NotFoundException(NOT_FOUND);
    return p;
  }

  async companyDirectory(v: CompanyViewer, q: { q?: string; category?: string; country?: string }): Promise<CompanyPartnersView> {
    const requests = await this.rows({ companyId: v.companyId });
    if (!v.browse || !v.programId) return { canBrowse: false, categories: [], countries: [], partners: [], requests };
    const all = await this.prisma.client.partner.findMany({ where: this.visibleWhere(v.programId), orderBy: { name: 'asc' } });
    const cards = await this.cards(all);
    const { rows: cats } = await this.categoryMap(false);
    const categories = cats.map((c) => ({ id: c.id, name: c.name, partners: cards.filter((p) => p.categories.some((x) => x.id === c.id)).length })).filter((c) => c.partners > 0);
    const countries = [...new Set(all.flatMap((p) => p.countries))].sort((a, b) => a.localeCompare(b, 'fa'));
    const term = q.q ? norm(q.q) : '';
    const partners = cards.filter((p, i) => {
      if (q.category && !p.categories.some((c) => c.id === q.category)) return false;
      if (q.country && !p.countries.includes(q.country)) return false;
      if (term) {
        const hay = norm([p.name, p.summary, all[i]!.services, ...p.categories.map((c) => c.name)].join(' '));
        if (!hay.includes(term)) return false;
      }
      return true;
    });
    return { canBrowse: true, categories, countries, partners, requests };
  }

  async companyPartner(v: CompanyViewer, id: string): Promise<PartnerView & { requests: PartnerRequestRow[] }> {
    const p = await this.visible(v, id);
    return { ...(await this.view(p)), requests: await this.rows({ companyId: v.companyId, partnerId: id }) };
  }

  async request(v: CompanyViewer, actor: Actor, input: { partnerId: string; kind: PartnerRequestKind; need: string }): Promise<PartnerRequestView> {
    if (!v.browse || !v.enrollmentId || !v.programId) throw new ForbiddenException('درخواست به شرکا برای شرکت‌های در حال اجرای برنامه است.');
    const partner = await this.visible(v, input.partnerId);
    const open = await this.prisma.client.partnerRequest.findFirst({ where: { companyId: v.companyId, partnerId: partner.id, status: { in: OPEN } } });
    if (open) throw new ConflictException({ message: 'برای این شریک یک درخواست باز دارید؛ پیگیری‌اش را در همان درخواست ببینید.', code: 'open', id: open.id });
    const r = await this.prisma.client.$transaction(async (tx) => {
      const created = await tx.partnerRequest.create({ data: { partnerId: partner.id, enrollmentId: v.enrollmentId!, companyId: v.companyId, programId: v.programId!, kind: input.kind, need: input.need, requestedById: actor.id } });
      await tx.partnerRequestEntry.create({ data: { requestId: created.id, status: 'submitted', actorId: actor.id } });
      return created;
    });
    await this.audit.record({ actorId: actor.id, action: 'partner_request.created', entityType: 'partner_request', entityId: r.id, ip: actor.ip, data: { partnerId: partner.id, companyId: v.companyId, kind: input.kind } });
    return this.detail(r.id, { companyId: v.companyId });
  }

  // ─── Requests ──────────────────────────────────────────────────────────────

  private async rows(where: Prisma.PartnerRequestWhereInput): Promise<PartnerRequestRow[]> {
    const rows = await this.prisma.client.partnerRequest.findMany({ where, include: { partner: { select: { id: true, name: true } } }, orderBy: { createdAt: 'desc' }, take: 200 });
    return this.toRows(rows);
  }

  private async toRows(rows: RequestRow[]): Promise<PartnerRequestRow[]> {
    const [companies, programs] = await Promise.all([this.companies.names(rows.map((r) => r.companyId)), this.programs.titles(rows.map((r) => r.programId))]);
    return rows.map((r) => ({
      id: r.id,
      partner: r.partner,
      company: { id: r.companyId, name: companies.get(r.companyId) ?? '—' },
      program: { id: r.programId, name: programs.get(r.programId) ?? '—' },
      kind: r.kind as PartnerRequestKind,
      status: r.status as PartnerRequestStatus,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  }

  async adminRequests(status?: PartnerRequestStatus | 'open'): Promise<PartnerRequestRow[]> {
    return this.rows(status === 'open' ? { status: { in: OPEN } } : status ? { status } : {});
  }

  /** `company` limits to its own requests and hides internal notes; staff see everything. */
  async detail(id: string, company?: { companyId: string }, canUpdate = false): Promise<PartnerRequestView> {
    const r = await this.prisma.client.partnerRequest.findFirst({ where: { id, ...(company ? { companyId: company.companyId } : {}) }, include: { partner: { select: { id: true, name: true } }, entries: { orderBy: { createdAt: 'asc' } } } });
    if (!r) throw new NotFoundException(REQUEST_NOT_FOUND);
    const [row] = await this.toRows([r]);
    const people = await this.users.basics([r.requestedById, ...r.entries.map((e) => e.actorId)]);
    const who = (u: string) => people.get(u)?.fullName ?? '—';
    return {
      ...row!,
      need: r.need,
      requestedBy: who(r.requestedById),
      // The company sees the accelerator team as one voice, never staff names or internal notes.
      history: r.entries.map((e) => ({ at: e.createdAt.toISOString(), status: e.status as PartnerRequestStatus, message: e.message, ...(company ? {} : { note: e.note }), by: company && e.actorId !== r.requestedById ? 'تیم شتاب‌دهنده' : who(e.actorId) })),
      version: r.version,
      canUpdate,
    };
  }

  async updateRequest(actor: Actor, id: string, input: { status: PartnerRequestStatus; message: string; note: string; version: number }): Promise<PartnerRequestView> {
    const r = await this.prisma.client.partnerRequest.findUnique({ where: { id } });
    if (!r) throw new NotFoundException(REQUEST_NOT_FOUND);
    if (!OPEN.includes(r.status as PartnerRequestStatus)) throw new ConflictException('این درخواست بسته شده است و تغییر نمی‌کند.');
    if (input.status === 'submitted') throw new BadRequestException({ message: 'وضعیت را «در حال هماهنگی»، «معرفی انجام شد» یا «بسته شد» بگذارید.', fields: { status: 'وضعیت تازه را انتخاب کنید.' } });
    if (input.status === r.status && !input.message && !input.note) throw new BadRequestException({ message: 'وضعیت تغییری نکرده است؛ پیام یا یادداشتی بنویسید.', fields: { message: 'پیام یا یادداشتی بنویسید.' } });
    await this.prisma.client.$transaction(async (tx) => {
      const res = await tx.partnerRequest.updateMany({ where: { id, version: input.version }, data: { status: input.status, version: { increment: 1 } } });
      if (!res.count) throw new ConflictException('این درخواست در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.');
      await tx.partnerRequestEntry.create({ data: { requestId: id, status: input.status, message: input.message, note: input.note, actorId: actor.id } });
    });
    await this.audit.record({ actorId: actor.id, action: 'partner_request.updated', entityType: 'partner_request', entityId: id, ip: actor.ip, data: { before: r.status, after: input.status } });
    return this.detail(id, undefined, true);
  }
}
