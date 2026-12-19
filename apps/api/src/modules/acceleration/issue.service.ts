import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { correctiveOverdue, tehranYmd, type CorrectiveActionInput, type CorrectiveActionView, type IssueKind, type IssueSeverity, type IssueStatus, type IssueView, type MeetingActionOwner, type MeetingActionStatus } from '@radar/contracts';
import type { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';

type Actor = { id: string; ip: string | null };
type IssueDb = Prisma.CompanyIssueGetPayload<{ include: { actions: true } }>;
type ActionDb = Prisma.CorrectiveActionGetPayload<object>;
export interface IssueOwner {
  enrollmentId: string;
  companyId: string;
  programId: string;
}
/** Who may be named as responsible: company members and coaches of the program (resolved by the companies module). */
export interface Assignable {
  company: Set<string>;
  team: Set<string>;
}

const STALE = { message: 'این مورد در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.', code: 'stale' };
const ymd = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

/**
 * Issues and corrective actions of one enrollment (6.5c, P-55; Coach §3.4 F). The acceleration module owns the
 * rows; the companies module decides who may see and change them (coaches of the program, admins).
 */
@Injectable()
export class IssueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UserDirectoryService,
    private readonly audit: AuditService,
  ) {}

  private check(actions: CorrectiveActionInput[], who: Assignable) {
    actions.forEach((a, i) => {
      if (a.ownerUserId && !(a.owner === 'company' ? who.company : who.team).has(a.ownerUserId)) {
        throw new BadRequestException({ message: 'مسئول انتخاب‌شده عضو این طرف نیست.', fields: { [`actions.${i}.ownerUserId`]: 'مسئول دیگری انتخاب کنید.' } });
      }
    });
  }

  private actionData(a: CorrectiveActionInput, actorId: string) {
    return { title: a.title, owner: a.owner, ownerUserId: a.ownerUserId, dueOn: a.dueOn ? new Date(`${a.dueOn}T00:00:00Z`) : null, createdById: actorId };
  }

  async list(enrollmentId: string): Promise<IssueDb[]> {
    return this.prisma.client.companyIssue.findMany({ where: { enrollmentId }, include: { actions: { orderBy: { createdAt: 'asc' } } }, orderBy: [{ status: 'asc' }, { createdAt: 'desc' }], take: 300 });
  }

  /** Open and high-severity open issues, and overdue corrective actions, per enrollment. */
  async counts(enrollmentIds: string[]): Promise<Map<string, { open: number; high: number; overdueActions: number }>> {
    const out = new Map<string, { open: number; high: number; overdueActions: number }>();
    if (!enrollmentIds.length) return out;
    const today = tehranYmd(new Date());
    const rows = await this.prisma.client.companyIssue.findMany({
      where: { enrollmentId: { in: enrollmentIds }, status: 'open' },
      select: { enrollmentId: true, severity: true, actions: { where: { status: 'open', dueOn: { not: null } }, select: { status: true, dueOn: true } } },
    });
    for (const r of rows) {
      const c = out.get(r.enrollmentId) ?? { open: 0, high: 0, overdueActions: 0 };
      c.open++;
      if (r.severity === 'high') c.high++;
      c.overdueActions += r.actions.filter((a) => correctiveOverdue(a.status as MeetingActionStatus, ymd(a.dueOn), today)).length;
      out.set(r.enrollmentId, c);
    }
    return out;
  }

  /**
   * Issues across every company for the admin's read-only view (7.3d2, P-66). Free text matches the issue title;
   * company names are matched by the caller (companies module) and passed as companyIds.
   */
  async search(f: { status: 'open' | 'resolved' | 'all'; severity?: IssueSeverity; kind?: IssueKind; programId?: string; overdue?: boolean; q?: string; companyIds?: string[]; skip: number; take: number }): Promise<{ rows: IssueDb[]; total: number }> {
    const today = new Date(`${tehranYmd(new Date())}T00:00:00Z`);
    const and: Prisma.CompanyIssueWhereInput[] = [];
    if (f.status !== 'all') and.push({ status: f.status });
    if (f.severity) and.push({ severity: f.severity });
    if (f.kind) and.push({ kind: f.kind });
    if (f.programId) and.push({ programId: f.programId });
    if (f.overdue) and.push({ status: 'open', actions: { some: { status: 'open', dueOn: { lt: today } } } });
    if (f.q) and.push({ OR: [{ title: { contains: f.q, mode: 'insensitive' } }, ...(f.companyIds?.length ? [{ companyId: { in: f.companyIds } }] : [])] });
    const where: Prisma.CompanyIssueWhereInput = { AND: and };
    const [total, rows] = await Promise.all([
      this.prisma.client.companyIssue.count({ where }),
      this.prisma.client.companyIssue.findMany({ where, include: { actions: true }, orderBy: [{ status: 'asc' }, { createdAt: 'desc' }], skip: f.skip, take: f.take }),
    ]);
    // High severity first among open issues of the page, newest first otherwise.
    const rank = (r: IssueDb) => (r.status === 'open' ? (r.severity === 'high' ? 0 : r.severity === 'medium' ? 1 : 2) : 3);
    rows.sort((a, b) => rank(a) - rank(b) || b.createdAt.getTime() - a.createdAt.getTime());
    return { rows, total };
  }

  /** Totals for the admin view: open, open high-severity, overdue open actions, resolved in the last 30 days. */
  async totals(): Promise<{ open: number; high: number; overdueActions: number; resolved30: number }> {
    const today = new Date(`${tehranYmd(new Date())}T00:00:00Z`);
    const [open, high, overdueActions, resolved30] = await Promise.all([
      this.prisma.client.companyIssue.count({ where: { status: 'open' } }),
      this.prisma.client.companyIssue.count({ where: { status: 'open', severity: 'high' } }),
      this.prisma.client.correctiveAction.count({ where: { status: 'open', dueOn: { lt: today }, issue: { status: 'open' } } }),
      this.prisma.client.companyIssue.count({ where: { status: 'resolved', resolvedAt: { gte: new Date(Date.now() - 30 * 86_400_000) } } }),
    ]);
    return { open, high, overdueActions, resolved30 };
  }

  private async find(owner: IssueOwner, id: string): Promise<IssueDb> {
    const i = await this.prisma.client.companyIssue.findUnique({ where: { id }, include: { actions: true } });
    if (!i || i.enrollmentId !== owner.enrollmentId) throw new NotFoundException('این مورد پیدا نشد.');
    return i;
  }

  async create(actor: Actor, owner: IssueOwner, who: Assignable, input: { kind: IssueKind; severity: IssueSeverity; title: string; description: string; actions: CorrectiveActionInput[] }): Promise<string> {
    this.check(input.actions, who);
    const issue = await this.prisma.client.companyIssue.create({
      data: { ...owner, kind: input.kind, severity: input.severity, title: input.title, description: input.description, createdById: actor.id, actions: { create: input.actions.map((a) => this.actionData(a, actor.id)) } },
    });
    await this.audit.record({ actorId: actor.id, action: 'issue.created', entityType: 'company', entityId: owner.companyId, ip: actor.ip, data: { issueId: issue.id, kind: input.kind, severity: input.severity, title: input.title, actions: input.actions.length } });
    return issue.id;
  }

  async update(actor: Actor, owner: IssueOwner, id: string, input: { kind: IssueKind; severity: IssueSeverity; title: string; description: string; expectedUpdatedAt: string }): Promise<void> {
    const before = await this.find(owner, id);
    const { count } = await this.prisma.client.companyIssue.updateMany({ where: { id, updatedAt: new Date(input.expectedUpdatedAt) }, data: { kind: input.kind, severity: input.severity, title: input.title, description: input.description } });
    if (!count) throw new ConflictException(STALE);
    await this.audit.record({ actorId: actor.id, action: 'issue.updated', entityType: 'company', entityId: owner.companyId, ip: actor.ip, data: { issueId: id, before: { kind: before.kind, severity: before.severity, title: before.title }, after: { kind: input.kind, severity: input.severity, title: input.title } } });
  }

  async resolve(actor: Actor, owner: IssueOwner, id: string, resolution: string, expectedUpdatedAt: string): Promise<void> {
    const i = await this.find(owner, id);
    if (i.status !== 'open') throw new ConflictException({ message: 'این مورد پیش‌تر حل شده است.', code: 'resolved' });
    const { count } = await this.prisma.client.companyIssue.updateMany({ where: { id, status: 'open', updatedAt: new Date(expectedUpdatedAt) }, data: { status: 'resolved', resolution, resolvedAt: new Date(), resolvedById: actor.id } });
    if (!count) throw new ConflictException(STALE);
    await this.audit.record({ actorId: actor.id, action: 'issue.resolved', entityType: 'company', entityId: owner.companyId, ip: actor.ip, data: { issueId: id, resolution, openActions: i.actions.filter((a) => a.status === 'open').length } });
  }

  async reopen(actor: Actor, owner: IssueOwner, id: string, expectedUpdatedAt: string): Promise<void> {
    const i = await this.find(owner, id);
    if (i.status !== 'resolved') throw new ConflictException({ message: 'این مورد باز است.', code: 'open' });
    // The earlier resolution stays in the audit log; the row keeps the current state.
    const { count } = await this.prisma.client.companyIssue.updateMany({ where: { id, status: 'resolved', updatedAt: new Date(expectedUpdatedAt) }, data: { status: 'open', resolution: null, resolvedAt: null, resolvedById: null } });
    if (!count) throw new ConflictException(STALE);
    await this.audit.record({ actorId: actor.id, action: 'issue.reopened', entityType: 'company', entityId: owner.companyId, ip: actor.ip, data: { issueId: id, previousResolution: i.resolution } });
  }

  async addAction(actor: Actor, owner: IssueOwner, id: string, who: Assignable, input: CorrectiveActionInput): Promise<void> {
    const i = await this.find(owner, id);
    if (i.status !== 'open') throw new BadRequestException('به مورد حل‌شده اقدام تازه اضافه نمی‌شود؛ اول آن را باز کنید.');
    if (i.actions.length >= 20) throw new BadRequestException('حداکثر ۲۰ اقدام برای هر مورد.');
    this.check([input], who);
    const a = await this.prisma.client.correctiveAction.create({ data: { issueId: id, ...this.actionData(input, actor.id) } });
    await this.prisma.client.companyIssue.update({ where: { id }, data: { updatedAt: new Date() } });
    await this.audit.record({ actorId: actor.id, action: 'corrective_action.created', entityType: 'company', entityId: owner.companyId, ip: actor.ip, data: { issueId: id, actionId: a.id, title: input.title, owner: input.owner, dueOn: input.dueOn } });
  }

  async setActionStatus(actor: Actor, owner: IssueOwner, id: string, actionId: string, status: MeetingActionStatus): Promise<void> {
    const i = await this.find(owner, id);
    const a = i.actions.find((x) => x.id === actionId);
    if (!a) throw new NotFoundException('این اقدام پیدا نشد.');
    if (a.status === status) return;
    await this.prisma.client.correctiveAction.update({ where: { id: actionId }, data: { status, doneAt: status === 'open' ? null : new Date(), doneById: status === 'open' ? null : actor.id } });
    await this.prisma.client.companyIssue.update({ where: { id }, data: { updatedAt: new Date() } });
    await this.audit.record({ actorId: actor.id, action: `corrective_action.${status === 'open' ? 'reopened' : status}`, entityType: 'company', entityId: owner.companyId, ip: actor.ip, data: { issueId: id, actionId, from: a.status, to: status } });
  }

  async views(rows: IssueDb[]): Promise<IssueView[]> {
    const ids = rows.flatMap((r) => [r.createdById, r.resolvedById, ...r.actions.flatMap((a) => [a.ownerUserId, a.doneById])]).filter((x): x is string => !!x);
    const people = await this.users.basics(ids);
    const ref = (id: string | null) => {
      const p = id ? people.get(id) : undefined;
      return p ? { id: p.id, fullName: p.fullName } : null;
    };
    const today = tehranYmd(new Date());
    const action = (a: ActionDb): CorrectiveActionView => ({
      id: a.id,
      title: a.title,
      owner: a.owner as MeetingActionOwner,
      ownerUser: ref(a.ownerUserId),
      dueOn: ymd(a.dueOn),
      status: a.status as MeetingActionStatus,
      overdue: correctiveOverdue(a.status as MeetingActionStatus, ymd(a.dueOn), today),
      doneAt: a.doneAt?.toISOString() ?? null,
      by: ref(a.doneById),
    });
    return rows.map((r) => ({
      id: r.id,
      kind: r.kind as IssueKind,
      severity: r.severity as IssueSeverity,
      status: r.status as IssueStatus,
      title: r.title,
      description: r.description,
      resolution: r.resolution,
      resolvedAt: r.resolvedAt?.toISOString() ?? null,
      resolvedBy: ref(r.resolvedById),
      createdBy: ref(r.createdById),
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      actions: [...r.actions].sort((x, y) => x.createdAt.getTime() - y.createdAt.getTime()).map(action),
    }));
  }
}
