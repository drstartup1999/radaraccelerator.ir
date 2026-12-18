import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  MEETING_RECORD_LIMITS,
  meetingActionOverdue,
  tehranYmd,
  type MeetingAction,
  type MeetingActionOwner,
  type MeetingActionRow,
  type MeetingActionStatus,
  type MeetingRecordRow,
  type MeetingRecordSave,
  type MeetingRecordState,
  type MeetingRecordsView,
  type MeetingRecordView,
  type NamedRef,
} from '@radar/contracts';
import type { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CompaniesService } from '../companies/companies.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { CalendarService, type Actor, type CalendarScope } from './calendar.service.js';

type EventRow = Prisma.CalendarEventGetPayload<{ include: { record: { include: { actions: true } } } }>;
type ActionRow = Prisma.MeetingActionGetPayload<object>;
type RecordRow = Prisma.MeetingRecordGetPayload<{ include: { actions: true } }>;

const DAY = 86_400_000;
const uniq = <T>(xs: Iterable<T>) => [...new Set(xs)];
const ACTION_ORDER: Record<MeetingActionStatus, number> = { open: 0, done: 1, cancelled: 2 };

/**
 * Meeting records and agreed actions (6.4d, P-52; Coach §3.5 C, Company §13.5 E–F). A record hangs on one held company
 * meeting of the unified calendar; mentoring sessions keep the mentor's report instead (P-49).
 * - Writers: admins with programs.manage, coaches of the meeting's program, and its organizer or lead.
 * - The company reads a record only after it is shared, never the internal notes; it marks its own actions done.
 * - Nothing is lost: every save is audited with before and after; actions removed after sharing stay as cancelled.
 */
@Injectable()
export class MeetingRecordsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly calendar: CalendarService,
    private readonly companies: CompaniesService,
    private readonly programs: ProgramsService,
    private readonly audit: AuditService,
  ) {}

  /** Why this meeting cannot take a record (staff wording); null when it can. */
  private blocked(e: { companyId: string | null; status: string; startsAt: Date; source: Prisma.JsonValue }): string | null {
    if (!e.companyId) return 'صورت‌جلسه برای جلسه‌هایی است که به یک شرکت مربوط‌اند.';
    if ((e.source as { module?: string } | null)?.module === 'mentorship') return 'جلسه‌ی منتورینگ با گزارش جلسه‌ی منتور ثبت می‌شود.';
    if (e.status === 'cancelled') return 'جلسه‌ی لغوشده صورت‌جلسه ندارد.';
    if (e.startsAt > new Date()) return 'صورت‌جلسه بعد از شروع جلسه نوشته می‌شود.';
    return null;
  }

  private writer(scope: CalendarScope, e: { programId: string | null; organizerId: string; responsibleId: string | null }): boolean {
    switch (scope.kind) {
      case 'admin':
        return scope.manage;
      case 'coach':
        return (!!e.programId && scope.programIds.includes(e.programId)) || e.organizerId === scope.userId || e.responsibleId === scope.userId;
      case 'staff':
        return e.organizerId === scope.userId || e.responsibleId === scope.userId;
      case 'member':
        return false;
    }
  }

  /** The company reads only shared records of its own company's meetings. */
  private readable(scope: CalendarScope, e: EventRow): boolean {
    if (scope.kind !== 'member') return true;
    return !!e.record?.sharedAt && !!e.companyId && scope.companyIds.includes(e.companyId);
  }

  private async event(scope: CalendarScope, id: string): Promise<EventRow> {
    const e = await this.prisma.client.calendarEvent.findFirst({ where: { AND: [this.calendar.visible(scope), { id }] }, include: { record: { include: { actions: true } } } });
    if (!e) throw new NotFoundException('این جلسه پیدا نشد یا به آن دسترسی ندارید.');
    return e;
  }

  /** People an action can name: the meeting company's members and the program's staff. */
  private async owners(e: { companyId: string | null; programId: string | null }): Promise<MeetingRecordState['owners']> {
    const [members, staff] = await Promise.all([e.companyId ? this.companies.members([e.companyId]) : Promise.resolve([]), e.programId ? this.programs.staffOf([e.programId]) : Promise.resolve([])]);
    const names = await this.calendar.names({ userIds: [...members.map((m) => m.userId), ...staff.map((s) => s.userId)] });
    const ref = (id: string): NamedRef => ({ id, name: names.users.get(id) ?? '—' });
    const byName = (a: NamedRef, b: NamedRef) => a.name.localeCompare(b.name, 'fa');
    return { company: uniq(members.map((m) => m.userId)).map(ref).sort(byName), team: uniq(staff.map((s) => s.userId)).map(ref).sort(byName) };
  }

  private canToggle(scope: CalendarScope, writer: boolean, a: { owner: string; status: string }): boolean {
    if (a.status === 'cancelled') return false;
    if (writer) return true;
    return scope.kind === 'member' && scope.write && a.owner === 'company';
  }

  private actionView(scope: CalendarScope, writer: boolean, a: ActionRow, users: Map<string, string>, today: string): MeetingAction {
    const status = a.status as MeetingActionStatus;
    return {
      id: a.id,
      title: a.title,
      owner: a.owner as MeetingActionOwner,
      ownerUser: a.ownerUserId ? { id: a.ownerUserId, name: users.get(a.ownerUserId) ?? '—' } : null,
      dueOn: a.dueOn,
      status,
      overdue: meetingActionOverdue(status, a.dueOn, today),
      doneBy: a.doneById ? (users.get(a.doneById) ?? '—') : null,
      doneAt: a.doneAt?.toISOString() ?? null,
      canToggle: this.canToggle(scope, writer, a),
    };
  }

  private sortActions<T extends { status: string; dueOn: string | null; sortOrder: number }>(xs: T[]): T[] {
    return [...xs].sort((a, b) => ACTION_ORDER[a.status as MeetingActionStatus] - ACTION_ORDER[b.status as MeetingActionStatus] || a.sortOrder - b.sortOrder);
  }

  private async view(scope: CalendarScope, writer: boolean, r: RecordRow): Promise<MeetingRecordView> {
    const member = scope.kind === 'member';
    const actions = r.actions.filter((a) => !member || a.status !== 'cancelled');
    const names = await this.calendar.names({ userIds: [r.authorId, r.updatedById, ...actions.flatMap((a) => [a.ownerUserId, a.doneById])] });
    const today = tehranYmd(new Date());
    return {
      eventId: r.eventId,
      shared: !!r.sharedAt,
      sharedAt: r.sharedAt?.toISOString() ?? null,
      summary: r.summary,
      decisions: r.decisions,
      internalNotes: member ? '' : r.internalNotes,
      actions: this.sortActions(actions).map((a) => this.actionView(scope, writer, a, names.users, today)),
      // The company reads the team as one voice, not staff names (as with partner requests, P-50).
      author: member ? 'تیم شتاب‌دهنده' : (names.users.get(r.authorId) ?? '—'),
      updatedBy: member ? 'تیم شتاب‌دهنده' : (names.users.get(r.updatedById) ?? '—'),
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      version: r.version,
    };
  }

  async state(scope: CalendarScope, eventId: string): Promise<MeetingRecordState> {
    const e = await this.event(scope, eventId);
    const writer = this.writer(scope, e);
    const blocked = this.blocked(e);
    const r = e.record && this.readable(scope, e) ? e.record : null;
    return {
      record: r ? await this.view(scope, writer, r) : null,
      canRecord: writer && !blocked,
      blocked: scope.kind === 'member' ? null : blocked,
      owners: writer && !blocked ? await this.owners(e) : { company: [], team: [] },
    };
  }

  async save(scope: CalendarScope, actor: Actor, eventId: string, input: MeetingRecordSave): Promise<MeetingRecordState> {
    const e = await this.event(scope, eventId);
    if (!this.writer(scope, e)) throw new ForbiddenException('صورت‌جلسه را تیم کوچینگ برنامه، برگزارکننده یا مسئول جلسه می‌نویسد.');
    const blocked = this.blocked(e);
    if (blocked) throw new BadRequestException({ message: blocked, code: 'not_recordable' });
    const current = e.record;
    if (current ? input.version !== current.version : input.version !== null) throw new ConflictException({ message: 'صورت‌جلسه در این فاصله تغییر کرده است؛ صفحه را دوباره باز کنید.', code: 'stale' });

    // Actions name only the meeting's company members or the program's staff.
    const owners = await this.owners(e);
    const allowed = { company: new Set(owners.company.map((x) => x.id)), team: new Set(owners.team.map((x) => x.id)) };
    const fields: Record<string, string> = {};
    input.actions.forEach((a, i) => {
      if (a.ownerUserId && !allowed[a.owner].has(a.ownerUserId)) fields[`actions.${i}.ownerUserId`] = a.owner === 'company' ? 'این فرد عضو شرکت این جلسه نیست.' : 'این فرد از کادر برنامه نیست.';
    });
    const existing = new Map((current?.actions ?? []).map((a) => [a.id, a]));
    input.actions.forEach((a, i) => {
      if (a.id && !existing.has(a.id)) fields[`actions.${i}.id`] = 'این اقدام در این صورت‌جلسه نیست.';
    });
    if (Object.keys(fields).length) throw new BadRequestException({ message: 'چند مورد را اصلاح کنید.', fields });

    const shared = !!current?.sharedAt || input.share;
    const kept = new Set(input.actions.map((a) => a.id).filter((x): x is string => !!x));
    const removed = [...existing.values()].filter((a) => !kept.has(a.id) && a.status !== 'cancelled');
    const recordId = await this.prisma.client.$transaction(async (tx) => {
      const rec = current
        ? await tx.meetingRecord.update({
            where: { id: current.id },
            data: { summary: input.summary, decisions: input.decisions, internalNotes: input.internalNotes, updatedById: actor.id, version: { increment: 1 }, ...(input.share && !current.sharedAt ? { sharedAt: new Date() } : {}) },
          })
        : await tx.meetingRecord.create({
            data: { eventId, summary: input.summary, decisions: input.decisions, internalNotes: input.internalNotes, authorId: actor.id, updatedById: actor.id, sharedAt: input.share ? new Date() : null },
          });
      for (const [i, a] of input.actions.entries()) {
        const data = { title: a.title, owner: a.owner, ownerUserId: a.ownerUserId, dueOn: a.dueOn, sortOrder: i };
        if (a.id) await tx.meetingAction.update({ where: { id: a.id }, data: existing.get(a.id)!.status === 'cancelled' ? { ...data, status: 'open', doneById: null, doneAt: null } : data });
        else await tx.meetingAction.create({ data: { ...data, recordId: rec.id } });
      }
      // Before sharing an action can go away; after, the company may have seen it, so it stays as cancelled.
      for (const a of removed) {
        if (current?.sharedAt) await tx.meetingAction.update({ where: { id: a.id }, data: { status: 'cancelled' } });
        else await tx.meetingAction.delete({ where: { id: a.id } });
      }
      return rec.id;
    });
    const before = current ? { summary: current.summary, decisions: current.decisions, internalNotes: current.internalNotes, shared: !!current.sharedAt, actions: current.actions.map((a) => ({ id: a.id, title: a.title, owner: a.owner, ownerUserId: a.ownerUserId, dueOn: a.dueOn, status: a.status })) } : null;
    await this.audit.record({
      actorId: actor.id,
      action: current ? (input.share && !current.sharedAt ? 'meeting_record.shared' : 'meeting_record.updated') : input.share ? 'meeting_record.shared' : 'meeting_record.created',
      entityType: 'meeting_record',
      entityId: recordId,
      ip: actor.ip,
      data: { eventId, companyId: e.companyId, before, after: { summary: input.summary, decisions: input.decisions, internalNotes: input.internalNotes, shared, actions: input.actions } },
    });
    return this.state(scope, eventId);
  }

  async setActionDone(scope: CalendarScope, actor: Actor, eventId: string, actionId: string, done: boolean): Promise<MeetingRecordState> {
    const e = await this.event(scope, eventId);
    const writer = this.writer(scope, e);
    const a = e.record?.actions.find((x) => x.id === actionId);
    if (!a || !this.readable(scope, e)) throw new NotFoundException('این اقدام پیدا نشد.');
    if (!this.canToggle(scope, writer, a)) throw new ForbiddenException(scope.kind === 'member' ? 'شرکت فقط اقدام‌های خودش را انجام‌شده علامت می‌زند.' : 'اجازه‌ی تغییر این اقدام را ندارید.');
    if ((a.status === 'done') !== done) {
      await this.prisma.client.meetingAction.update({ where: { id: a.id }, data: done ? { status: 'done', doneById: actor.id, doneAt: new Date() } : { status: 'open', doneById: null, doneAt: null } });
      await this.audit.record({ actorId: actor.id, action: done ? 'meeting_action.done' : 'meeting_action.reopened', entityType: 'meeting_action', entityId: a.id, ip: actor.ip, data: { eventId, recordId: a.recordId, title: a.title } });
    }
    return this.state(scope, eventId);
  }

  /** Records, open actions and (for staff) held meetings still waiting for minutes. */
  async list(scope: CalendarScope): Promise<MeetingRecordsView> {
    const member = scope.kind === 'member';
    const visible = this.calendar.visible(scope);
    const rows = await this.prisma.client.calendarEvent.findMany({
      where: { AND: [visible, member ? { companyId: { in: scope.companyIds }, record: { sharedAt: { not: null } } } : { record: { isNot: null } }] },
      include: { record: { include: { actions: true } } },
      orderBy: { startsAt: 'desc' },
      take: 200,
    });
    let pending: EventRow[] = [];
    if (!member) {
      const now = new Date();
      const candidates = await this.prisma.client.calendarEvent.findMany({
        where: { AND: [visible, { record: null, companyId: { not: null }, status: { not: 'cancelled' }, startsAt: { lte: now, gte: new Date(now.getTime() - MEETING_RECORD_LIMITS.pendingDays * DAY) } }] },
        include: { record: { include: { actions: true } } },
        orderBy: { startsAt: 'desc' },
        take: 100,
      });
      pending = candidates.filter((e) => !this.blocked(e) && this.writer(scope, e));
    }
    const all = [...rows, ...pending];
    const actions = rows.flatMap((e) => e.record!.actions.filter((a) => a.status === 'open').map((a) => ({ a, e })));
    const names = await this.calendar.names({ programIds: all.map((e) => e.programId), companyIds: all.map((e) => e.companyId), userIds: actions.flatMap(({ a }) => [a.ownerUserId, a.doneById]) });
    const today = tehranYmd(new Date());
    const company = (id: string | null): NamedRef | null => (id ? { id, name: names.companies.get(id) ?? '—' } : null);
    const ev = (e: EventRow) => ({ id: e.id, title: e.title, startsAt: e.startsAt.toISOString() });
    const records: MeetingRecordRow[] = rows.map((e) => {
      const xs = e.record!.actions.filter((a) => a.status !== 'cancelled');
      return {
        event: ev(e),
        company: company(e.companyId),
        program: e.programId ? { id: e.programId, name: names.programs.get(e.programId) ?? '—' } : null,
        shared: !!e.record!.sharedAt,
        actions: xs.length,
        openActions: xs.filter((a) => a.status === 'open').length,
        overdueActions: xs.filter((a) => meetingActionOverdue(a.status as MeetingActionStatus, a.dueOn, today)).length,
        updatedAt: e.record!.updatedAt.toISOString(),
      };
    });
    const open: MeetingActionRow[] = actions
      .map(({ a, e }) => ({ ...this.actionView(scope, this.writer(scope, e), a, names.users, today), event: ev(e), company: company(e.companyId) }))
      .sort((x, y) => (x.dueOn ?? '9999').localeCompare(y.dueOn ?? '9999') || x.event.startsAt.localeCompare(y.event.startsAt));
    return { records, pending: pending.map((e) => ({ ...ev(e), company: company(e.companyId) })), actions: open };
  }
}
