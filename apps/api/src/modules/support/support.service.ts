import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, type OnModuleInit } from '@nestjs/common';
import {
  COMPANY_DOC_KINDS,
  COMPANY_DOC_MAX_MB,
  DEFAULT_TICKET_CATEGORIES,
  TICKET_PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
  ticketNumber,
  type AdminTicketQuery,
  type AdminTicketsPage,
  type AdminTicketView,
  type CompanyTicketsView,
  type CompanyTicketView,
  type FileMeta,
  type TicketCategoryView,
  type TicketEventKind,
  type TicketMessageView,
  type TicketPriority,
  type TicketRow,
  type TicketStatus,
} from '@radar/contracts';
import type { Prisma } from '@radar/db';
import type { Readable } from 'node:stream';
import { DomainEvents } from '../../core/events.js';
import { PrismaService } from '../../core/prisma.service.js';
import { AccessService } from '../access/access.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CompaniesService } from '../companies/companies.service.js';
import { FilesService } from '../files/files.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { SupportDeskService } from './support-desk.service.js';

export interface Actor {
  id: string;
  ip: string | null;
}

/**
 * Who is looking (P-60):
 * - company: every member of one company sees and works all of that company's tickets, never another's.
 * - staff: admins with support.view read every ticket; support.manage answers, assigns and changes them.
 */
export type TicketViewer = { kind: 'company'; userId: string; companyId: string } | { kind: 'staff'; userId: string; canManage: boolean };

/** Integration point for notifications (spec §11): the ticket core announces, it never sends anything itself. */
export type TicketListener = (e: { type: 'ticket.created' | 'ticket.replied' | 'ticket.assigned' | 'ticket.status' | 'ticket.priority' | 'ticket.closed' | 'ticket.reopened'; ticketId: string; companyId: string; actorId: string; data?: Record<string, unknown> }) => void | Promise<void>;

/** A company may reopen its own closed ticket for this long; after that it opens a new one. */
export const REOPEN_DAYS = 14;
const PAGE = 20;
const NOT_FOUND = 'این تیکت پیدا نشد یا به آن دسترسی ندارید.';
const RANK: Record<TicketPriority, number> = { normal: 0, important: 1, urgent: 2 };
const FILE_PURPOSE = 'ticket';

type TicketWith = Prisma.SupportTicketGetPayload<{ include: { messages: true; events: true } }>;

/** The one central ticket core (Global Support & Ticketing spec). */
@Injectable()
export class SupportService implements OnModuleInit {
  private readonly listeners: TicketListener[] = [];
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly companies: CompaniesService,
    private readonly users: UserDirectoryService,
    private readonly files: FilesService,
    private readonly audit: AuditService,
    private readonly desk: SupportDeskService,
    private readonly events: DomainEvents,
  ) {}

  /** Built-in categories exist in every environment; their names stay as admins left them. */
  async onModuleInit() {
    for (const [i, c] of DEFAULT_TICKET_CATEGORIES.entries()) {
      await this.prisma.client.ticketCategory.upsert({ where: { key: c.key }, create: { key: c.key, name: c.name, description: c.description, position: i }, update: {} });
    }
  }

  subscribe(listener: TicketListener) {
    this.listeners.push(listener);
  }

  private async emit(e: Parameters<TicketListener>[0]) {
    for (const l of this.listeners) await Promise.resolve(l(e)).catch(() => undefined);
    await this.publish(e).catch(() => undefined);
  }

  /** Domain events for notifications (P-69): the company hears support's actions; the assignee hears the company. */
  private async publish(e: Parameters<TicketListener>[0]) {
    const t = await this.prisma.client.supportTicket.findUnique({ where: { id: e.ticketId }, select: { subject: true, assigneeId: true } });
    if (!t) return;
    const ref = { kind: 'ticket', id: e.ticketId, companyId: e.companyId };
    const company = { companyIds: [e.companyId] };
    const bySupport = (await this.companies.membershipsFor([e.actorId])).get(e.actorId)?.id !== e.companyId;
    const send = (type: string, audience: { userIds?: string[]; companyIds?: string[] }) => this.events.publish({ type, actorId: e.actorId, audience, ref, subject: t.subject });
    if (e.type === 'ticket.replied') {
      if (bySupport) await send('ticket.replied', company);
      else if (t.assigneeId) await send('ticket.company_replied', { userIds: [t.assigneeId] });
    } else if (e.type === 'ticket.status' && bySupport) await send('ticket.status', company);
    else if (e.type === 'ticket.closed' && bySupport) await send('ticket.closed', company);
    else if (e.type === 'ticket.assigned' && t.assigneeId) await send('ticket.assigned', { userIds: [t.assigneeId] });
  }

  // ─── Viewers ───────────────────────────────────────────────────────────────

  async companyViewer(userId: string): Promise<Extract<TicketViewer, { kind: 'company' }>> {
    const company = (await this.companies.membershipsFor([userId])).get(userId);
    if (!company) throw new ForbiddenException('شما عضو هیچ شرکتی نیستید.');
    return { kind: 'company', userId, companyId: company.id };
  }

  async staffViewer(userId: string): Promise<Extract<TicketViewer, { kind: 'staff' }>> {
    return { kind: 'staff', userId, canManage: await this.access.can(userId, 'support.manage') };
  }

  // ─── Reading ───────────────────────────────────────────────────────────────

  async categories(activeOnly = true): Promise<TicketCategoryView[]> {
    const rows = await this.prisma.client.ticketCategory.findMany({ where: activeOnly ? { active: true } : {}, orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] });
    return rows.map((c) => ({ id: c.id, name: c.name, description: c.description }));
  }

  /** Active admins who may answer tickets (support.manage, or super admin). */
  async agents(): Promise<{ id: string; name: string }[]> {
    const ids = await this.access.userIdsWithPermission('support.manage');
    const people = await this.users.basics(ids);
    return [...people.values()].filter((p) => p.active).map((p) => ({ id: p.id, name: p.fullName })).sort((a, b) => a.name.localeCompare(b.name, 'fa'));
  }

  private async rows(rows: Prisma.SupportTicketGetPayload<{ include: { _count: { select: { messages: true } } } }>[]): Promise<TicketRow[]> {
    const [companies, people, cats] = await Promise.all([
      this.companies.names([...new Set(rows.map((r) => r.companyId))]),
      this.users.basics([...new Set(rows.flatMap((r) => [r.createdById, ...(r.assigneeId ? [r.assigneeId] : [])]))]),
      this.prisma.client.ticketCategory.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.categoryId))] } } }),
    ]);
    const catName = new Map(cats.map((c) => [c.id, c.name]));
    return rows.map((r) => ({
      id: r.id,
      number: ticketNumber(r.seq),
      subject: r.subject,
      category: catName.get(r.categoryId) ?? '—',
      priority: r.priority as TicketPriority,
      status: r.status as TicketStatus,
      companyId: r.companyId,
      companyName: companies.get(r.companyId) ?? 'شرکت',
      createdByName: people.get(r.createdById)?.fullName ?? '—',
      assignee: r.assigneeId ? { id: r.assigneeId, name: people.get(r.assigneeId)?.fullName ?? '—' } : null,
      messages: r._count.messages,
      createdAt: r.createdAt.toISOString(),
      lastActivityAt: r.lastActivityAt.toISOString(),
      awaitingSupport: r.status !== 'closed' && r.lastFromCustomer,
    }));
  }

  async companyList(v: Extract<TicketViewer, { kind: 'company' }>): Promise<CompanyTicketsView> {
    const [rows, categories, availability] = await Promise.all([
      this.prisma.client.supportTicket.findMany({ where: { companyId: v.companyId }, orderBy: { lastActivityAt: 'desc' }, take: 300, include: { _count: { select: { messages: { where: { internal: false } } } } } }),
      this.categories(),
      this.desk.availability(),
    ]);
    const tickets = await this.rows(rows);
    return {
      tickets,
      categories,
      availability,
      counts: { active: tickets.filter((t) => t.status !== 'closed').length, waitingYou: tickets.filter((t) => t.status === 'waiting_user' || t.status === 'answered').length },
    };
  }

  async adminList(v: Extract<TicketViewer, { kind: 'staff' }>, q: AdminTicketQuery): Promise<AdminTicketsPage> {
    const active: Prisma.SupportTicketWhereInput = { status: { not: 'closed' } };
    const byFilter: Record<AdminTicketQuery['filter'], Prisma.SupportTicketWhereInput> = {
      active,
      unassigned: { ...active, assigneeId: null },
      mine: { ...active, assigneeId: v.userId },
      awaiting: { ...active, lastFromCustomer: true },
      waiting_user: { status: 'waiting_user' },
      closed: { status: 'closed' },
      all: {},
    };
    const num = /^(?:TK-)?0*(\d{1,9})$/i.exec(q.q.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))));
    const companyIds = q.q && !num ? (await this.companies.directory()).filter((c) => c.name.includes(q.q)).map((c) => c.id) : [];
    const search: Prisma.SupportTicketWhereInput = q.q ? { OR: [...(num ? [{ seq: Number(num[1]) }] : []), { subject: { contains: q.q, mode: 'insensitive' as const } }, ...(companyIds.length ? [{ companyId: { in: companyIds } }] : [])] } : {};
    const where: Prisma.SupportTicketWhereInput = {
      AND: [byFilter[q.filter], search, q.priority ? { priority: q.priority } : {}, q.category ? { categoryId: q.category } : {}, q.company ? { companyId: q.company } : {}, q.assignee ? { assigneeId: q.assignee } : {}],
    };
    const orderBy: Prisma.SupportTicketOrderByWithRelationInput[] = q.sort === 'created' ? [{ createdAt: 'desc' }] : q.sort === 'priority' ? [{ priorityRank: 'desc' }, { lastActivityAt: 'desc' }] : [{ lastActivityAt: 'desc' }];
    const [rows, total, cActive, cUnassigned, cUrgent, cAwaiting, cMine, categories, agents, company] = await Promise.all([
      this.prisma.client.supportTicket.findMany({ where, orderBy, skip: (q.page - 1) * PAGE, take: PAGE, include: { _count: { select: { messages: true } } } }),
      this.prisma.client.supportTicket.count({ where }),
      this.prisma.client.supportTicket.count({ where: active }),
      this.prisma.client.supportTicket.count({ where: byFilter.unassigned }),
      this.prisma.client.supportTicket.count({ where: { ...active, priority: 'urgent' } }),
      this.prisma.client.supportTicket.count({ where: byFilter.awaiting }),
      this.prisma.client.supportTicket.count({ where: byFilter.mine }),
      this.categories(false),
      this.agents(),
      q.company ? this.companies.names([q.company]) : Promise.resolve(new Map<string, string>()),
    ]);
    return {
      items: await this.rows(rows),
      total,
      page: q.page,
      pageSize: PAGE,
      counts: { active: cActive, unassigned: cUnassigned, urgent: cUrgent, awaiting: cAwaiting, mine: cMine },
      company: q.company ? { id: q.company, name: company.get(q.company) ?? 'شرکت' } : null,
      categories,
      agents,
    };
  }

  private async load(v: TicketViewer, id: string): Promise<TicketWith> {
    const t = await this.prisma.client.supportTicket.findFirst({
      where: { id, ...(v.kind === 'company' ? { companyId: v.companyId } : {}) },
      include: { messages: { orderBy: { createdAt: 'asc' } }, events: { orderBy: { createdAt: 'asc' } } },
    });
    if (!t) throw new NotFoundException(NOT_FOUND);
    return t;
  }

  private async thread(t: TicketWith, withInternal: boolean): Promise<TicketMessageView[]> {
    const messages = t.messages.filter((m) => withInternal || !m.internal);
    const [people, files] = await Promise.all([
      this.users.basics(messages.map((m) => m.authorId)),
      this.files.owned({ type: 'company', id: t.companyId }, messages.flatMap((m) => m.fileIds), FILE_PURPOSE),
    ]);
    return messages.map((m) => ({
      id: m.id,
      side: m.fromStaff ? 'support' : 'company',
      author: people.get(m.authorId)?.fullName ?? '—',
      body: m.body,
      internal: m.internal,
      files: m.fileIds.map((f) => files.get(f)).filter((f): f is FileMeta => !!f),
      at: m.createdAt.toISOString(),
    }));
  }

  private async base(t: TicketWith) {
    const cat = await this.prisma.client.ticketCategory.findUnique({ where: { id: t.categoryId } });
    const people = await this.users.basics([t.createdById, ...(t.assigneeId ? [t.assigneeId] : [])]);
    return {
      id: t.id,
      number: ticketNumber(t.seq),
      subject: t.subject,
      category: { id: t.categoryId, name: cat?.name ?? '—' },
      priority: t.priority as TicketPriority,
      status: t.status as TicketStatus,
      createdByName: people.get(t.createdById)?.fullName ?? '—',
      createdAt: t.createdAt.toISOString(),
      lastActivityAt: t.lastActivityAt.toISOString(),
      firstResponseAt: t.firstResponseAt?.toISOString() ?? null,
      resolvedAt: t.resolvedAt?.toISOString() ?? null,
      rating: t.rating && t.ratedAt ? { value: t.rating, comment: t.ratingComment ?? '', at: t.ratedAt.toISOString() } : null,
      version: t.version,
      assigneeName: t.assigneeId ? (people.get(t.assigneeId)?.fullName ?? null) : null,
      assigneeId: t.assigneeId,
    };
  }

  private canCompanyReopen(t: { status: string; resolvedAt: Date | null }) {
    return t.status === 'closed' && !!t.resolvedAt && Date.now() - t.resolvedAt.getTime() <= REOPEN_DAYS * 86_400_000;
  }

  async companyDetail(v: Extract<TicketViewer, { kind: 'company' }>, id: string): Promise<CompanyTicketView> {
    const t = await this.load(v, id);
    const { assigneeId: _a, ...b } = await this.base(t);
    const closed = t.status === 'closed';
    return { ...b, thread: await this.thread(t, false), canReply: !closed, canClose: !closed, canRate: closed && t.rating === null, canReopen: this.canCompanyReopen(t) };
  }

  async adminDetail(v: Extract<TicketViewer, { kind: 'staff' }>, id: string): Promise<AdminTicketView> {
    const t = await this.load(v, id);
    const [{ assigneeId, assigneeName, ...b }, thread, names, agents, categories, canned] = await Promise.all([this.base(t), this.thread(t, true), this.companies.names([t.companyId]), this.agents(), this.categories(false), v.canManage ? this.desk.cannedFor(t.categoryId) : Promise.resolve([])]);
    const actorIds = t.events.flatMap((e) => [e.actorId, ...(e.kind === 'assigned' ? [e.fromValue, e.toValue] : [])]).filter((x): x is string => !!x);
    const people = await this.users.basics(actorIds);
    const catName = new Map(categories.map((c) => [c.id, c.name]));
    const label = (kind: string, value: string | null) => {
      if (value === null) return kind === 'assigned' ? 'صف عمومی' : null;
      if (kind === 'status') return TICKET_STATUS_LABELS[value as TicketStatus] ?? value;
      if (kind === 'priority') return TICKET_PRIORITY_LABELS[value as TicketPriority] ?? value;
      if (kind === 'category') return catName.get(value) ?? '—';
      if (kind === 'assigned') return people.get(value)?.fullName ?? '—';
      if (kind === 'rated') return `${value} از ۵`.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!);
      return value;
    };
    return {
      ...b,
      company: { id: t.companyId, name: names.get(t.companyId) ?? 'شرکت' },
      assignee: assigneeId ? { id: assigneeId, name: assigneeName ?? '—' } : null,
      thread,
      history: t.events.map((e) => ({ id: e.id, kind: e.kind as TicketEventKind, actor: e.actorId ? (people.get(e.actorId)?.fullName ?? '—') : 'سامانه', from: label(e.kind, e.fromValue), to: label(e.kind, e.toValue), at: e.createdAt.toISOString() })),
      canManage: v.canManage,
      agents,
      categories,
      canned,
    };
  }

  // ─── Files ─────────────────────────────────────────────────────────────────

  /** Uploads an attachment for a ticket message (owner = the company the ticket belongs to). */
  async upload(actor: Actor, companyId: string, file: { name: string; body: Buffer }): Promise<FileMeta> {
    return this.files.store({ owner: { type: 'company', id: companyId }, purpose: FILE_PURPOSE, name: file.name, body: file.body, kinds: COMPANY_DOC_KINDS, maxMb: COMPANY_DOC_MAX_MB, actorId: actor.id });
  }

  /** Staff upload for one ticket; the file belongs to that ticket's company. */
  async staffUpload(v: Extract<TicketViewer, { kind: 'staff' }>, actor: Actor, ticketId: string, file: { name: string; body: Buffer }): Promise<FileMeta> {
    if (!v.canManage) throw new ForbiddenException('برای پاسخ به تیکت مجوز ندارید.');
    const t = await this.load(v, ticketId);
    return this.upload(actor, t.companyId, file);
  }

  /** A file of a message of this ticket; companies never open a file of an internal note. */
  async openFile(v: TicketViewer, ticketId: string, fileId: string): Promise<{ meta: FileMeta; mime: string; stream: Readable }> {
    const t = await this.load(v, ticketId);
    const m = t.messages.find((x) => x.fileIds.includes(fileId) && (v.kind === 'staff' || !x.internal));
    if (!m) throw new NotFoundException('فایل پیدا نشد.');
    return this.files.open({ type: 'company', id: t.companyId }, fileId);
  }

  private async checkFiles(companyId: string, ids: string[]) {
    if (!ids.length) return;
    const owned = await this.files.owned({ type: 'company', id: companyId }, ids, FILE_PURPOSE);
    if (ids.some((id) => !owned.has(id))) throw new BadRequestException({ message: 'یکی از پیوست‌ها پیدا نشد؛ دوباره بارگذاری کنید.' });
  }

  // ─── Writing ───────────────────────────────────────────────────────────────

  async create(v: Extract<TicketViewer, { kind: 'company' }>, actor: Actor, input: { categoryId: string; subject: string; body: string; fileIds: string[] }): Promise<CompanyTicketView> {
    const cat = await this.prisma.client.ticketCategory.findFirst({ where: { id: input.categoryId, active: true } });
    if (!cat) throw new BadRequestException({ message: 'دسته را انتخاب کنید.', fields: { categoryId: 'این دسته در دسترس نیست.' } });
    const fileIds = [...new Set(input.fileIds)];
    await this.checkFiles(v.companyId, fileIds);
    // Tickets are always accepted (spec §7); one filed while support is closed waits for the next period.
    const availability = await this.desk.availability();
    const outsideHours = !!availability && !availability.open;
    const t = await this.prisma.client.$transaction(async (tx) => {
      const created = await tx.supportTicket.create({ data: { companyId: v.companyId, createdById: actor.id, categoryId: cat.id, subject: input.subject, outsideHours, events: { create: { actorId: actor.id, kind: 'created' } } } });
      const msg = await tx.ticketMessage.create({ data: { ticketId: created.id, authorId: actor.id, fromStaff: false, body: input.body, fileIds } });
      await this.files.link(tx, { type: 'company', id: v.companyId }, fileIds, { type: 'ticket_message', id: msg.id });
      return created;
    });
    await this.audit.record({ actorId: actor.id, action: 'ticket.created', entityType: 'support_ticket', entityId: t.id, ip: actor.ip, data: { number: ticketNumber(t.seq), companyId: v.companyId, category: cat.name } });
    await this.emit({ type: 'ticket.created', ticketId: t.id, companyId: v.companyId, actorId: actor.id });
    return this.companyDetail(v, t.id);
  }

  /** A public message from the company, or support's reply / internal note. */
  async reply(v: TicketViewer, actor: Actor, id: string, input: { body: string; fileIds: string[]; internal?: boolean; status?: TicketStatus }): Promise<void> {
    const t = await this.load(v, id);
    if (t.status === 'closed') throw new ConflictException({ message: v.kind === 'company' ? 'این تیکت بسته است. برای پیگیری آن را دوباره باز کنید یا تیکت تازه بسازید.' : 'این تیکت بسته است؛ اول آن را دوباره باز کنید.' });
    const staff = v.kind === 'staff';
    if (staff && !v.canManage) throw new ForbiddenException('برای پاسخ به تیکت مجوز ندارید.');
    const internal = staff && !!input.internal;
    const fileIds = [...new Set(input.fileIds)];
    await this.checkFiles(t.companyId, fileIds);
    const now = new Date();
    // The company writing again puts an answered or waiting ticket back in support's queue.
    const next: TicketStatus = staff ? (input.status ?? (internal ? (t.status as TicketStatus) : 'answered')) : t.status === 'answered' || t.status === 'waiting_user' ? 'open' : (t.status as TicketStatus);
    await this.prisma.client.$transaction(async (tx) => {
      const msg = await tx.ticketMessage.create({ data: { ticketId: t.id, authorId: actor.id, fromStaff: staff, internal, body: input.body, fileIds } });
      await this.files.link(tx, { type: 'company', id: t.companyId }, fileIds, { type: 'ticket_message', id: msg.id });
      const data: Prisma.SupportTicketUpdateInput = { status: next, version: { increment: 1 } };
      if (!internal) {
        data.lastActivityAt = now;
        data.lastFromCustomer = !staff;
        if (staff && !t.firstResponseAt) {
          data.firstResponseAt = now;
          data.firstResponderId = actor.id;
        }
      }
      // An agent who answers a ticket of the general queue takes it (dedicated from then on).
      if (staff && !internal && !t.assigneeId) {
        data.assigneeId = actor.id;
        await tx.ticketEvent.create({ data: { ticketId: t.id, actorId: actor.id, kind: 'assigned', fromValue: null, toValue: actor.id } });
      }
      if (next !== t.status) await tx.ticketEvent.create({ data: { ticketId: t.id, actorId: actor.id, kind: 'status', fromValue: t.status, toValue: next } });
      await tx.supportTicket.update({ where: { id: t.id }, data });
    });
    await this.audit.record({ actorId: actor.id, action: internal ? 'ticket.note' : 'ticket.replied', entityType: 'support_ticket', entityId: t.id, ip: actor.ip, data: { by: staff ? 'support' : 'company', status: next, files: fileIds.length } });
    if (!internal) await this.emit({ type: 'ticket.replied', ticketId: t.id, companyId: t.companyId, actorId: actor.id, data: { by: staff ? 'support' : 'company' } });
  }

  /** Support changes status, priority, category or the assignee; each change is a history row. */
  async update(v: Extract<TicketViewer, { kind: 'staff' }>, actor: Actor, id: string, input: { status?: TicketStatus; priority?: TicketPriority; categoryId?: string; assigneeId?: string | null; version: number }): Promise<AdminTicketView> {
    if (!v.canManage) throw new ForbiddenException('برای مدیریت تیکت مجوز ندارید.');
    const t = await this.load(v, id);
    if (t.version !== input.version) throw new ConflictException({ message: 'این تیکت در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.' });
    if (input.status && t.status === 'closed') throw new ConflictException({ message: 'تیکت بسته است؛ برای تغییر وضعیت اول آن را دوباره باز کنید.' });
    if (input.categoryId && !(await this.prisma.client.ticketCategory.findUnique({ where: { id: input.categoryId } }))) throw new BadRequestException({ message: 'این دسته پیدا نشد.' });
    if (input.assigneeId && !(await this.agents()).some((a) => a.id === input.assigneeId)) throw new BadRequestException({ message: 'این شخص کارشناس پشتیبانی نیست.', fields: { assigneeId: 'کارشناس پشتیبانی را انتخاب کنید.' } });
    const changes: { kind: TicketEventKind; from: string | null; to: string | null }[] = [];
    const data: Prisma.SupportTicketUpdateManyMutationInput = {};
    if (input.status && input.status !== t.status) {
      changes.push({ kind: 'status', from: t.status, to: input.status });
      data.status = input.status;
    }
    if (input.priority && input.priority !== t.priority) {
      changes.push({ kind: 'priority', from: t.priority, to: input.priority });
      data.priority = input.priority;
      data.priorityRank = RANK[input.priority];
    }
    if (input.categoryId && input.categoryId !== t.categoryId) {
      changes.push({ kind: 'category', from: t.categoryId, to: input.categoryId });
      data.categoryId = input.categoryId;
    }
    if (input.assigneeId !== undefined && input.assigneeId !== t.assigneeId) {
      changes.push({ kind: 'assigned', from: t.assigneeId, to: input.assigneeId });
      data.assigneeId = input.assigneeId;
    }
    if (!changes.length) return this.adminDetail(v, id);
    const n = await this.prisma.client.$transaction(async (tx) => {
      const r = await tx.supportTicket.updateMany({ where: { id, version: t.version }, data: { ...data, version: { increment: 1 } } });
      if (r.count) await tx.ticketEvent.createMany({ data: changes.map((c) => ({ ticketId: id, actorId: actor.id, kind: c.kind, fromValue: c.from, toValue: c.to })) });
      return r.count;
    });
    if (!n) throw new ConflictException({ message: 'این تیکت در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.' });
    for (const c of changes) {
      const action = c.kind === 'assigned' ? 'ticket.assigned' : c.kind === 'status' ? 'ticket.status' : c.kind === 'priority' ? 'ticket.priority' : 'ticket.category';
      await this.audit.record({ actorId: actor.id, action, entityType: 'support_ticket', entityId: id, ip: actor.ip, data: { from: c.from, to: c.to } });
      if (action !== 'ticket.category') await this.emit({ type: action, ticketId: id, companyId: t.companyId, actorId: actor.id, data: { from: c.from, to: c.to } });
    }
    return this.adminDetail(v, id);
  }

  async close(v: TicketViewer, actor: Actor, id: string, version: number): Promise<void> {
    if (v.kind === 'staff' && !v.canManage) throw new ForbiddenException('برای مدیریت تیکت مجوز ندارید.');
    const t = await this.load(v, id);
    if (t.status === 'closed') throw new ConflictException({ message: 'این تیکت پیش‌تر بسته شده است.' });
    if (t.version !== version) throw new ConflictException({ message: 'این تیکت در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.' });
    const now = new Date();
    await this.prisma.client.$transaction([
      this.prisma.client.supportTicket.update({ where: { id }, data: { status: 'closed', resolvedAt: now, closedById: actor.id, lastActivityAt: now, version: { increment: 1 } } }),
      this.prisma.client.ticketEvent.create({ data: { ticketId: id, actorId: actor.id, kind: 'closed', fromValue: t.status, toValue: 'closed' } }),
    ]);
    await this.audit.record({ actorId: actor.id, action: 'ticket.closed', entityType: 'support_ticket', entityId: id, ip: actor.ip, data: { by: v.kind === 'staff' ? 'support' : 'company' } });
    await this.emit({ type: 'ticket.closed', ticketId: id, companyId: t.companyId, actorId: actor.id });
  }

  /** Support reopens any closed ticket; the company its own within REOPEN_DAYS of closing. The old rating is kept in history. */
  async reopen(v: TicketViewer, actor: Actor, id: string, version: number): Promise<void> {
    if (v.kind === 'staff' && !v.canManage) throw new ForbiddenException('برای مدیریت تیکت مجوز ندارید.');
    const t = await this.load(v, id);
    if (t.status !== 'closed') throw new ConflictException({ message: 'این تیکت باز است.' });
    if (v.kind === 'company' && !this.canCompanyReopen(t)) throw new ConflictException({ message: `تیکت‌های بسته تا ${REOPEN_DAYS.toLocaleString('fa-IR')} روز دوباره باز می‌شوند؛ لطفاً تیکت تازه بسازید.` });
    if (t.version !== version) throw new ConflictException({ message: 'این تیکت در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.' });
    await this.prisma.client.$transaction([
      this.prisma.client.supportTicket.update({ where: { id }, data: { status: 'open', resolvedAt: null, closedById: null, rating: null, ratingComment: null, ratedAt: null, lastFromCustomer: v.kind === 'company', lastActivityAt: new Date(), version: { increment: 1 } } }),
      this.prisma.client.ticketEvent.create({ data: { ticketId: id, actorId: actor.id, kind: 'reopened', fromValue: 'closed', toValue: 'open' } }),
    ]);
    await this.audit.record({ actorId: actor.id, action: 'ticket.reopened', entityType: 'support_ticket', entityId: id, ip: actor.ip, data: { by: v.kind === 'staff' ? 'support' : 'company' } });
    await this.emit({ type: 'ticket.reopened', ticketId: id, companyId: t.companyId, actorId: actor.id });
  }

  async rate(v: Extract<TicketViewer, { kind: 'company' }>, actor: Actor, id: string, input: { rating: number; comment: string }): Promise<CompanyTicketView> {
    const t = await this.load(v, id);
    if (t.status !== 'closed') throw new ConflictException({ message: 'امتیاز بعد از بسته شدن تیکت ثبت می‌شود.' });
    if (t.rating !== null) throw new ConflictException({ message: 'برای این تیکت پیش‌تر امتیاز ثبت شده است.' });
    await this.prisma.client.$transaction([
      this.prisma.client.supportTicket.update({ where: { id }, data: { rating: input.rating, ratingComment: input.comment || null, ratedAt: new Date(), version: { increment: 1 } } }),
      this.prisma.client.ticketEvent.create({ data: { ticketId: id, actorId: actor.id, kind: 'rated', toValue: String(input.rating) } }),
    ]);
    await this.audit.record({ actorId: actor.id, action: 'ticket.rated', entityType: 'support_ticket', entityId: id, ip: actor.ip, data: { rating: input.rating } });
    return this.companyDetail(v, id);
  }
}

