import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  CRM_CATEGORY_LABELS,
  CRM_LIMITS,
  CRM_STATUS_LABELS,
  CRM_STATUSES,
  DOCUMENT_FILE_KINDS,
  tehranDayEnd,
  tehranDayStart,
  tehranYmd,
  type CrmCategory,
  type CrmContactView,
  type CrmEntryKind,
  type CrmEntryView,
  type CrmListQuery,
  type CrmListView,
  type CrmPerson,
  type CrmRecordView,
  type CrmRow,
  type CrmStatus,
} from '@radar/contracts';
import type { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { AccessService } from '../access/access.service.js';
import { AuditService } from '../audit/audit.service.js';
import { FilesService } from '../files/files.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';

export type Actor = { id: string; ip: string | null };

/**
 * Who is looking (P-65, Admin §6.2 «accessible to authorized Admins and Coaches with the same access level»):
 * - admin: companies.view reads, companies.manage records and changes;
 * - coach: every coach reads and records, the same as an admin with companies.manage.
 */
export type CrmViewer = { userId: string; canEdit: boolean };

type RecordRow = Prisma.CrmRecordGetPayload<{ include: { _count: { select: { contacts: { where: { archived: false } } } } } }>;

const NOT_FOUND = 'این رابطه پیدا نشد.';
const owner = (id: string) => ({ type: 'crm', id }) as const;
const ymdOf = (d: Date | null) => (d ? tehranYmd(d) : '');
const changed = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);

/** Public service of the internal CRM module (Admin §6.2). */
@Injectable()
export class CrmService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly users: UserDirectoryService,
    private readonly files: FilesService,
    private readonly audit: AuditService,
  ) {}

  async adminViewer(userId: string): Promise<CrmViewer> {
    return { userId, canEdit: await this.access.can(userId, 'companies.manage') };
  }

  coachViewer(userId: string): CrmViewer {
    return { userId, canEdit: true };
  }

  private requireEdit(viewer: CrmViewer) {
    if (!viewer.canEdit) throw new ForbiddenException('برای ثبت در CRM، مجوز «مدیریت شرکت‌ها و CRM» لازم است.');
  }

  /** People who can be responsible for a relationship: admins with companies.manage and active coaches. */
  async owners(): Promise<CrmPerson[]> {
    const [admins, coaches] = await Promise.all([this.access.userIdsWithPermission('companies.manage'), this.access.userIdsWithRole('coach')]);
    const basics = await this.users.basics([...admins, ...coaches]);
    return [...basics.values()].filter((u) => u.active).map((u) => ({ id: u.id, name: u.fullName })).sort((a, b) => a.name.localeCompare(b.name, 'fa'));
  }

  private async validOwner(id: string) {
    if (!id) return null;
    if (!(await this.owners()).some((o) => o.id === id)) throw new BadRequestException({ message: 'مسئول انتخاب‌شده معتبر نیست.', fields: { ownerId: 'مسئول را از فهرست انتخاب کنید.' } });
    return id;
  }

  // ─── List ──────────────────────────────────────────────────────────────────

  private dueWindow(now = new Date()) {
    const today = tehranYmd(now);
    const start = tehranDayStart(today);
    const weekEnd = tehranDayEnd(tehranYmd(new Date(start.getTime() + 6 * 86_400_000)));
    return { start, weekEnd };
  }

  private rows(rows: RecordRow[], names: Map<string, { id: string; fullName: string }>): CrmRow[] {
    const { start } = this.dueWindow();
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      category: r.category as CrmCategory,
      status: r.status as CrmStatus,
      owner: r.ownerId && names.get(r.ownerId) ? { id: r.ownerId, name: names.get(r.ownerId)!.fullName } : null,
      city: r.city,
      nextFollowUp: ymdOf(r.nextFollowUp),
      overdue: !!r.nextFollowUp && r.nextFollowUp < start && r.status !== 'closed',
      contacts: r._count.contacts,
      lastActivityAt: r.lastActivityAt.toISOString(),
    }));
  }

  async list(viewer: CrmViewer, q: CrmListQuery): Promise<CrmListView> {
    const { start, weekEnd } = this.dueWindow();
    const open: Prisma.CrmRecordWhereInput = { status: { not: 'closed' } };
    const where: Prisma.CrmRecordWhereInput = { AND: [] };
    const and = where.AND as Prisma.CrmRecordWhereInput[];
    if (q.q) {
      const term = q.q;
      and.push({ OR: [{ name: { contains: term, mode: 'insensitive' } }, { city: { contains: term, mode: 'insensitive' } }, { summary: { contains: term, mode: 'insensitive' } }, { contacts: { some: { name: { contains: term, mode: 'insensitive' } } } }] });
    }
    if (q.category) and.push({ category: q.category });
    if (q.status) and.push({ status: q.status });
    if (q.owner === 'me') and.push({ ownerId: viewer.userId });
    else if (q.owner === 'none') and.push({ ownerId: null });
    else if (q.owner && /^[0-9a-f-]{36}$/i.test(q.owner)) and.push({ ownerId: q.owner });
    if (q.due === 'overdue') and.push(open, { nextFollowUp: { lt: start } });
    if (q.due === 'week') and.push(open, { nextFollowUp: { gte: start, lte: weekEnd } });

    const take = CRM_LIMITS.pageSize;
    const [total, rows, all, mine, overdue, week, statuses, owners] = await Promise.all([
      this.prisma.client.crmRecord.count({ where }),
      this.prisma.client.crmRecord.findMany({
        where,
        // Follow-ups due first, then the most recently active.
        orderBy: [{ nextFollowUp: { sort: 'asc', nulls: 'last' } }, { lastActivityAt: 'desc' }],
        skip: (q.page - 1) * take,
        take,
        include: { _count: { select: { contacts: { where: { archived: false } } } } },
      }),
      this.prisma.client.crmRecord.count(),
      this.prisma.client.crmRecord.count({ where: { ownerId: viewer.userId } }),
      this.prisma.client.crmRecord.count({ where: { ...open, nextFollowUp: { lt: start } } }),
      this.prisma.client.crmRecord.count({ where: { ...open, nextFollowUp: { gte: start, lte: weekEnd } } }),
      this.prisma.client.crmRecord.groupBy({ by: ['status'], _count: { _all: true } }),
      this.owners(),
    ]);
    const names = await this.users.basics(rows.map((r) => r.ownerId).filter((x): x is string => !!x));
    const byStatus = Object.fromEntries(CRM_STATUSES.map((s) => [s, statuses.find((x) => x.status === s)?._count._all ?? 0])) as Record<CrmStatus, number>;
    return { rows: this.rows(rows, names), total, page: q.page, pageSize: take, counts: { all, mine, overdue, week, byStatus }, owners, canEdit: viewer.canEdit };
  }

  // ─── Record ────────────────────────────────────────────────────────────────

  private async load(id: string) {
    const r = await this.prisma.client.crmRecord.findUnique({ where: { id }, include: { _count: { select: { contacts: { where: { archived: false } } } } } });
    if (!r) throw new NotFoundException(NOT_FOUND);
    return r;
  }

  async detail(viewer: CrmViewer, id: string): Promise<CrmRecordView> {
    const [r, contacts, entries, owners] = await Promise.all([
      this.load(id),
      this.prisma.client.crmContact.findMany({ where: { recordId: id }, orderBy: [{ archived: 'asc' }, { createdAt: 'asc' }] }),
      this.prisma.client.crmEntry.findMany({ where: { recordId: id }, orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }], take: 200 }),
      this.owners(),
    ]);
    const names = await this.users.basics([r.createdById, ...(r.ownerId ? [r.ownerId] : []), ...entries.map((e) => e.actorId)]);
    const files = await this.files.owned(owner(id), entries.map((e) => e.fileId).filter((x): x is string => !!x));
    const [row] = this.rows([r], names);
    const entryViews: CrmEntryView[] = entries.map((e) => {
      const f = e.fileId ? files.get(e.fileId) : undefined;
      return { id: e.id, kind: e.kind as CrmEntryKind, subject: e.subject, body: e.body, occurredOn: tehranYmd(e.occurredAt), actor: names.get(e.actorId)?.fullName ?? '—', createdAt: e.createdAt.toISOString(), file: f ? { id: f.id, name: f.name, size: f.size } : null };
    });
    const contactViews: CrmContactView[] = contacts.map((c) => ({ id: c.id, name: c.name, title: c.title, phone: c.phone, email: c.email, note: c.note, archived: c.archived }));
    return {
      ...row!,
      summary: r.summary,
      phone: r.phone,
      email: r.email,
      website: r.website,
      address: r.address,
      version: r.version,
      createdBy: names.get(r.createdById)?.fullName ?? '—',
      createdAt: r.createdAt.toISOString(),
      contactList: contactViews,
      entries: entryViews,
      owners,
      canEdit: viewer.canEdit,
    };
  }

  private fields(input: { name: string; category: CrmCategory; status: CrmStatus; ownerId: string | null; summary: string; city: string; phone: string; email: string; website: string; address: string; nextFollowUp: string }) {
    return {
      name: input.name,
      category: input.category,
      status: input.status,
      ownerId: input.ownerId,
      summary: input.summary,
      city: input.city,
      phone: input.phone,
      email: input.email,
      website: input.website,
      address: input.address,
      nextFollowUp: input.nextFollowUp ? tehranDayStart(input.nextFollowUp) : null,
    };
  }

  async create(viewer: CrmViewer, actor: Actor, input: { name: string; category: CrmCategory; status: CrmStatus; ownerId: string; summary: string; city: string; phone: string; email: string; website: string; address: string; nextFollowUp: string }): Promise<{ id: string }> {
    this.requireEdit(viewer);
    const ownerId = await this.validOwner(input.ownerId);
    await this.unique(input.name);
    const r = await this.prisma.client.$transaction(async (tx) => {
      const rec = await tx.crmRecord.create({ data: { ...this.fields({ ...input, ownerId }), createdById: actor.id } });
      await tx.crmEntry.create({ data: { recordId: rec.id, kind: 'change', subject: 'رابطه ثبت شد', occurredAt: new Date(), actorId: actor.id, data: { after: this.snapshot(rec) } } });
      return rec;
    });
    await this.audit.record({ actorId: actor.id, action: 'crm.created', entityType: 'crm_record', entityId: r.id, ip: actor.ip, data: { name: r.name, category: r.category, status: r.status } });
    return { id: r.id };
  }

  private snapshot(r: { name: string; category: string; status: string; ownerId: string | null; city: string; phone: string; email: string; website: string; address: string; summary: string; nextFollowUp: Date | null }) {
    return { name: r.name, category: r.category, status: r.status, ownerId: r.ownerId, city: r.city, phone: r.phone, email: r.email, website: r.website, address: r.address, summary: r.summary, nextFollowUp: ymdOf(r.nextFollowUp) };
  }

  /** A readable line for the history, e.g. «وضعیت: تازه ← در حال گفت‌وگو». */
  private async describe(before: ReturnType<CrmService['snapshot']>, after: ReturnType<CrmService['snapshot']>) {
    const people = await this.users.basics([before.ownerId, after.ownerId].filter((x): x is string => !!x));
    const who = (id: string | null) => (id ? (people.get(id)?.fullName ?? '—') : 'بدون مسئول');
    const parts: string[] = [];
    if (before.status !== after.status) parts.push(`وضعیت: ${CRM_STATUS_LABELS[before.status as CrmStatus]} ← ${CRM_STATUS_LABELS[after.status as CrmStatus]}`);
    if (before.ownerId !== after.ownerId) parts.push(`مسئول: ${who(before.ownerId)} ← ${who(after.ownerId)}`);
    if (before.category !== after.category) parts.push(`دسته: ${CRM_CATEGORY_LABELS[before.category as CrmCategory]} ← ${CRM_CATEGORY_LABELS[after.category as CrmCategory]}`);
    if (before.nextFollowUp !== after.nextFollowUp) parts.push(after.nextFollowUp ? 'تاریخ پیگیری بعدی تغییر کرد' : 'تاریخ پیگیری بعدی برداشته شد');
    const other = (['name', 'city', 'phone', 'email', 'website', 'address', 'summary'] as const).some((k) => before[k] !== after[k]);
    if (other) parts.push('اطلاعات سازمان به‌روز شد');
    return parts.join('؛ ');
  }

  async update(viewer: CrmViewer, actor: Actor, id: string, input: { version: number; name: string; category: CrmCategory; status: CrmStatus; ownerId: string; summary: string; city: string; phone: string; email: string; website: string; address: string; nextFollowUp: string }): Promise<CrmRecordView> {
    this.requireEdit(viewer);
    const before = await this.load(id);
    const ownerId = input.ownerId === before.ownerId ? before.ownerId : await this.validOwner(input.ownerId);
    if (input.name !== before.name) await this.unique(input.name, id);
    const data = this.fields({ ...input, ownerId });
    const b = this.snapshot(before);
    const a = this.snapshot({ ...before, ...data });
    if (!changed(a, b)) return this.detail(viewer, id);
    const line = await this.describe(b, a);
    await this.prisma.client.$transaction(async (tx) => {
      const res = await tx.crmRecord.updateMany({ where: { id, version: input.version }, data: { ...data, version: { increment: 1 }, lastActivityAt: new Date() } });
      if (!res.count) throw new ConflictException('این رابطه هم‌زمان در جای دیگری تغییر کرده است. صفحه را دوباره باز کنید.');
      await tx.crmEntry.create({ data: { recordId: id, kind: 'change', subject: line, occurredAt: new Date(), actorId: actor.id, data: { before: b, after: a } } });
    });
    await this.audit.record({ actorId: actor.id, action: 'crm.updated', entityType: 'crm_record', entityId: id, ip: actor.ip, data: { before: b, after: a } });
    return this.detail(viewer, id);
  }

  private async unique(name: string, except?: string) {
    const clash = await this.prisma.client.crmRecord.findFirst({ where: { name: { equals: name.trim(), mode: 'insensitive' }, ...(except ? { id: { not: except } } : {}) }, select: { id: true } });
    if (clash) throw new ConflictException({ message: 'رابطه‌ای با همین نام ثبت شده است.', fields: { name: 'رابطه‌ای با همین نام ثبت شده است.' } });
  }

  // ─── Contacts ──────────────────────────────────────────────────────────────

  async addContact(viewer: CrmViewer, actor: Actor, id: string, input: { name: string; title: string; phone: string; email: string; note: string }): Promise<CrmRecordView> {
    this.requireEdit(viewer);
    await this.load(id);
    if ((await this.prisma.client.crmContact.count({ where: { recordId: id, archived: false } })) >= CRM_LIMITS.contactsMax) throw new BadRequestException(`حداکثر ${CRM_LIMITS.contactsMax.toLocaleString('fa-IR')} مخاطب فعال.`);
    const c = await this.prisma.client.crmContact.create({ data: { recordId: id, ...input } });
    await this.touch(id);
    await this.audit.record({ actorId: actor.id, action: 'crm.contact_added', entityType: 'crm_record', entityId: id, ip: actor.ip, data: { contactId: c.id, name: c.name } });
    return this.detail(viewer, id);
  }

  async updateContact(viewer: CrmViewer, actor: Actor, id: string, contactId: string, input: { name: string; title: string; phone: string; email: string; note: string; archived: boolean }): Promise<CrmRecordView> {
    this.requireEdit(viewer);
    const before = await this.prisma.client.crmContact.findFirst({ where: { id: contactId, recordId: id } });
    if (!before) throw new NotFoundException('این مخاطب پیدا نشد.');
    const after = await this.prisma.client.crmContact.update({ where: { id: contactId }, data: input });
    await this.touch(id);
    const pick = (c: typeof before) => ({ name: c.name, title: c.title, phone: c.phone, email: c.email, note: c.note, archived: c.archived });
    await this.audit.record({ actorId: actor.id, action: input.archived && !before.archived ? 'crm.contact_archived' : 'crm.contact_updated', entityType: 'crm_record', entityId: id, ip: actor.ip, data: { contactId, before: pick(before), after: pick(after) } });
    return this.detail(viewer, id);
  }

  private touch(id: string) {
    return this.prisma.client.crmRecord.update({ where: { id }, data: { lastActivityAt: new Date() } });
  }

  // ─── History ───────────────────────────────────────────────────────────────

  async addEntry(viewer: CrmViewer, actor: Actor, id: string, input: { kind: 'note' | 'call' | 'meeting' | 'email'; subject: string; body: string; occurredOn: string; nextFollowUp: string }): Promise<CrmRecordView> {
    this.requireEdit(viewer);
    const r = await this.load(id);
    const occurredAt = tehranDayStart(input.occurredOn);
    if (occurredAt > tehranDayEnd(tehranYmd(new Date()))) throw new BadRequestException({ message: 'تاریخ ثبت نمی‌تواند در آینده باشد.', fields: { occurredOn: 'تاریخ امروز یا گذشته را انتخاب کنید.' } });
    const next = input.nextFollowUp === 'clear' ? null : input.nextFollowUp ? tehranDayStart(input.nextFollowUp) : undefined;
    await this.prisma.client.$transaction(async (tx) => {
      await tx.crmEntry.create({ data: { recordId: id, kind: input.kind, subject: input.subject, body: input.body, occurredAt, actorId: actor.id } });
      if (next !== undefined && ymdOf(next) !== ymdOf(r.nextFollowUp)) {
        await tx.crmEntry.create({ data: { recordId: id, kind: 'change', subject: next ? 'تاریخ پیگیری بعدی تغییر کرد' : 'تاریخ پیگیری بعدی برداشته شد', occurredAt: new Date(), actorId: actor.id, data: { before: { nextFollowUp: ymdOf(r.nextFollowUp) }, after: { nextFollowUp: ymdOf(next) } } } });
      }
      await tx.crmRecord.update({ where: { id }, data: { lastActivityAt: new Date(), ...(next !== undefined ? { nextFollowUp: next, version: { increment: 1 } } : {}) } });
    });
    await this.audit.record({ actorId: actor.id, action: 'crm.logged', entityType: 'crm_record', entityId: id, ip: actor.ip, data: { kind: input.kind, subject: input.subject, nextFollowUp: next === undefined ? undefined : ymdOf(next) } });
    return this.detail(viewer, id);
  }

  async addDocument(viewer: CrmViewer, actor: Actor, id: string, file: { name: string; subject: string; body: Buffer }): Promise<CrmRecordView> {
    this.requireEdit(viewer);
    await this.load(id);
    const meta = await this.files.store({ owner: owner(id), purpose: 'crm_document', name: file.name, body: file.body, kinds: DOCUMENT_FILE_KINDS, maxMb: CRM_LIMITS.documentMb, actorId: actor.id });
    await this.prisma.client.$transaction(async (tx) => {
      const e = await tx.crmEntry.create({ data: { recordId: id, kind: 'document', subject: file.subject, occurredAt: new Date(), fileId: meta.id, actorId: actor.id } });
      await this.files.link(tx, owner(id), [meta.id], { type: 'crm_entry', id: e.id });
      await tx.crmRecord.update({ where: { id }, data: { lastActivityAt: new Date() } });
    });
    await this.audit.record({ actorId: actor.id, action: 'crm.document_added', entityType: 'crm_record', entityId: id, ip: actor.ip, data: { fileId: meta.id, name: meta.name } });
    return this.detail(viewer, id);
  }

  async download(id: string, fileId: string) {
    await this.load(id);
    const linked = await this.prisma.client.crmEntry.findFirst({ where: { recordId: id, fileId }, select: { id: true } });
    if (!linked) throw new NotFoundException('این سند پیدا نشد.');
    return this.files.open(owner(id), fileId);
  }
}
