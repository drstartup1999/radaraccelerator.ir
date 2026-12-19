import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  CANNED_LIMITS,
  supportAvailability,
  supportHoursSchema,
  type AdminTicketCategoryView,
  type CannedResponseView,
  type CannedResponsesView,
  type SupportAvailability,
  type SupportHours,
  type SupportHoursView,
  type TicketCategoriesView,
} from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';

type Actor = { id: string; ip: string | null };
type Staff = { userId: string; canManage: boolean };
const STALE = 'این مورد در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.';

/**
 * The support desk's own settings (7.2b, P-61): canned responses, ticket categories and working hours.
 * Reading needs support.view; changing needs support.manage.
 */
@Injectable()
export class SupportDeskService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UserDirectoryService,
    private readonly audit: AuditService,
  ) {}

  private manage(v: Staff) {
    if (!v.canManage) throw new ForbiddenException('برای تغییر تنظیمات پشتیبانی مجوز «مدیریت پشتیبانی» لازم است.');
  }

  // ─── Working hours ─────────────────────────────────────────────────────────

  async hours(): Promise<{ hours: SupportHours | null; version: number; updatedAt: Date | null; updatedById: string | null }> {
    const row = await this.prisma.client.supportSettings.findUnique({ where: { id: 'default' } });
    if (!row) return { hours: null, version: 0, updatedAt: null, updatedById: null };
    const parsed = supportHoursSchema.safeParse({ ...(row.hours as object), version: row.version });
    if (!parsed.success) return { hours: null, version: row.version, updatedAt: row.updatedAt, updatedById: row.updatedById };
    const { version: _v, ...hours } = parsed.data;
    return { hours, version: row.version, updatedAt: row.updatedAt, updatedById: row.updatedById };
  }

  /** Support's status now; null while no working hours are set. */
  async availability(now = new Date()): Promise<SupportAvailability | null> {
    const { hours } = await this.hours();
    return hours ? supportAvailability(hours, now) : null;
  }

  async hoursView(v: Staff): Promise<SupportHoursView> {
    const h = await this.hours();
    const who = h.updatedById ? (await this.users.basics([h.updatedById])).get(h.updatedById)?.fullName ?? null : null;
    return { hours: h.hours, version: h.version, updatedAt: h.updatedAt?.toISOString() ?? null, updatedByName: who, availability: h.hours ? supportAvailability(h.hours, new Date()) : null, canManage: v.canManage };
  }

  async saveHours(v: Staff, actor: Actor, input: SupportHours & { version: number }): Promise<SupportHoursView> {
    this.manage(v);
    const { version, ...raw } = input;
    const hours: SupportHours = { ...raw, holidays: [...new Map(raw.holidays.map((x) => [x.date, x])).values()].sort((a, b) => a.date.localeCompare(b.date)) };
    const current = await this.prisma.client.supportSettings.findUnique({ where: { id: 'default' } });
    if ((current?.version ?? 0) !== version) throw new ConflictException({ message: STALE });
    if (current) {
      const r = await this.prisma.client.supportSettings.updateMany({ where: { id: 'default', version }, data: { hours, version: { increment: 1 }, updatedById: actor.id } });
      if (!r.count) throw new ConflictException({ message: STALE });
    } else {
      await this.prisma.client.supportSettings.create({ data: { id: 'default', hours, updatedById: actor.id } }).catch(() => {
        throw new ConflictException({ message: STALE });
      });
    }
    await this.audit.record({ actorId: actor.id, action: 'support.hours', entityType: 'support_settings', ip: actor.ip, data: { before: current?.hours ?? null, after: hours } });
    return this.hoursView(v);
  }

  // ─── Categories ────────────────────────────────────────────────────────────

  async categoriesView(v: Staff): Promise<TicketCategoriesView> {
    const [rows, all, open] = await Promise.all([
      this.prisma.client.ticketCategory.findMany({ orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] }),
      this.prisma.client.supportTicket.groupBy({ by: ['categoryId'], _count: { _all: true } }),
      this.prisma.client.supportTicket.groupBy({ by: ['categoryId'], where: { status: { not: 'closed' } }, _count: { _all: true } }),
    ]);
    const count = (list: typeof all, id: string) => list.find((x) => x.categoryId === id)?._count._all ?? 0;
    const items: AdminTicketCategoryView[] = rows.map((c) => ({ id: c.id, name: c.name, description: c.description, active: c.active, builtIn: !!c.key, tickets: count(all, c.id), openTickets: count(open, c.id) }));
    return { items, canManage: v.canManage };
  }

  private async nameFree(name: string, except?: string) {
    const clash = await this.prisma.client.ticketCategory.findFirst({ where: { name: { equals: name, mode: 'insensitive' }, ...(except ? { id: { not: except } } : {}) } });
    if (clash) throw new BadRequestException({ message: 'دسته‌ای با این نام هست.', fields: { name: 'این نام تکراری است.' } });
  }

  private async keepOneActive(except: string) {
    const others = await this.prisma.client.ticketCategory.count({ where: { active: true, id: { not: except } } });
    if (!others) throw new BadRequestException({ message: 'دست‌کم یک دسته باید فعال بماند تا شرکت‌ها بتوانند تیکت ثبت کنند.' });
  }

  async createCategory(v: Staff, actor: Actor, input: { name: string; description: string; active: boolean }): Promise<TicketCategoriesView> {
    this.manage(v);
    await this.nameFree(input.name);
    const last = await this.prisma.client.ticketCategory.aggregate({ _max: { position: true } });
    const c = await this.prisma.client.ticketCategory.create({ data: { name: input.name, description: input.description, active: input.active, position: (last._max.position ?? 0) + 1 } });
    await this.audit.record({ actorId: actor.id, action: 'support.category.created', entityType: 'ticket_category', entityId: c.id, ip: actor.ip, data: { name: c.name } });
    return this.categoriesView(v);
  }

  async updateCategory(v: Staff, actor: Actor, id: string, input: { name: string; description: string; active: boolean }): Promise<TicketCategoriesView> {
    this.manage(v);
    const c = await this.prisma.client.ticketCategory.findUnique({ where: { id } });
    if (!c) throw new NotFoundException('دسته پیدا نشد.');
    await this.nameFree(input.name, id);
    if (c.active && !input.active) await this.keepOneActive(id);
    await this.prisma.client.ticketCategory.update({ where: { id }, data: { name: input.name, description: input.description, active: input.active } });
    await this.audit.record({ actorId: actor.id, action: 'support.category.updated', entityType: 'ticket_category', entityId: id, ip: actor.ip, data: { before: { name: c.name, description: c.description, active: c.active }, after: input } });
    return this.categoriesView(v);
  }

  async moveCategory(v: Staff, id: string, direction: 'up' | 'down'): Promise<TicketCategoriesView> {
    this.manage(v);
    const rows = await this.prisma.client.ticketCategory.findMany({ orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] });
    const i = rows.findIndex((r) => r.id === id);
    if (i < 0) throw new NotFoundException('دسته پیدا نشد.');
    const j = direction === 'up' ? i - 1 : i + 1;
    if (j >= 0 && j < rows.length) {
      [rows[i], rows[j]] = [rows[j]!, rows[i]!];
      await this.prisma.client.$transaction(rows.map((r, k) => this.prisma.client.ticketCategory.update({ where: { id: r.id }, data: { position: k } })));
    }
    return this.categoriesView(v);
  }

  // ─── Canned responses ──────────────────────────────────────────────────────

  async cannedView(v: Staff): Promise<CannedResponsesView> {
    const [rows, cats] = await Promise.all([
      this.prisma.client.ticketCannedResponse.findMany({ orderBy: [{ active: 'desc' }, { title: 'asc' }] }),
      this.prisma.client.ticketCategory.findMany({ orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] }),
    ]);
    const people = await this.users.basics([...new Set(rows.map((r) => r.updatedById))]);
    const cat = new Map(cats.map((c) => [c.id, c.name]));
    const items: CannedResponseView[] = rows.map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      categoryId: r.categoryId,
      categoryName: r.categoryId ? (cat.get(r.categoryId) ?? null) : null,
      active: r.active,
      updatedAt: r.updatedAt.toISOString(),
      updatedByName: people.get(r.updatedById)?.fullName ?? '—',
      version: r.version,
    }));
    return { items, categories: cats.map((c) => ({ id: c.id, name: c.name, description: c.description })), canManage: v.canManage };
  }

  /** Active canned responses for a reply box, the ticket's own category first. */
  async cannedFor(categoryId: string): Promise<{ id: string; title: string; body: string; categoryId: string | null }[]> {
    const rows = await this.prisma.client.ticketCannedResponse.findMany({ where: { active: true, OR: [{ categoryId: null }, { categoryId }] }, orderBy: { title: 'asc' } });
    return rows.sort((a, b) => Number(b.categoryId === categoryId) - Number(a.categoryId === categoryId)).map((r) => ({ id: r.id, title: r.title, body: r.body, categoryId: r.categoryId }));
  }

  async saveCanned(v: Staff, actor: Actor, id: string | null, input: { title: string; body: string; categoryId: string; active: boolean; version: number | null }): Promise<CannedResponsesView> {
    this.manage(v);
    const categoryId = input.categoryId || null;
    if (categoryId && !(await this.prisma.client.ticketCategory.findUnique({ where: { id: categoryId } }))) throw new BadRequestException({ message: 'دسته پیدا نشد.', fields: { categoryId: 'این دسته نیست.' } });
    const clash = await this.prisma.client.ticketCannedResponse.findFirst({ where: { title: { equals: input.title, mode: 'insensitive' }, ...(id ? { id: { not: id } } : {}) } });
    if (clash) throw new BadRequestException({ message: 'پاسخ آماده‌ای با این عنوان هست.', fields: { title: 'این عنوان تکراری است.' } });
    const data = { title: input.title, body: input.body, categoryId, active: input.active, updatedById: actor.id };
    if (!id) {
      if ((await this.prisma.client.ticketCannedResponse.count()) >= CANNED_LIMITS.max) throw new BadRequestException({ message: `حداکثر ${CANNED_LIMITS.max.toLocaleString('fa-IR')} پاسخ آماده.` });
      const c = await this.prisma.client.ticketCannedResponse.create({ data });
      await this.audit.record({ actorId: actor.id, action: 'support.canned.created', entityType: 'ticket_canned_response', entityId: c.id, ip: actor.ip, data: { title: c.title } });
    } else {
      const c = await this.prisma.client.ticketCannedResponse.findUnique({ where: { id } });
      if (!c) throw new NotFoundException('پاسخ آماده پیدا نشد.');
      const r = await this.prisma.client.ticketCannedResponse.updateMany({ where: { id, version: input.version ?? -1 }, data: { ...data, version: { increment: 1 } } });
      if (!r.count) throw new ConflictException({ message: STALE });
      await this.audit.record({ actorId: actor.id, action: 'support.canned.updated', entityType: 'ticket_canned_response', entityId: id, ip: actor.ip, data: { before: { title: c.title, body: c.body, categoryId: c.categoryId, active: c.active }, after: data } });
    }
    return this.cannedView(v);
  }
}
