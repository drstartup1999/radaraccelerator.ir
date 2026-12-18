import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  COMPANY_DOC_KINDS,
  COMPANY_DOC_MAX_MB,
  countTasks,
  sortTasks,
  taskOverdue,
  tehranYmd,
  TASK_PRIORITY_LABELS,
  type FileMeta,
  type PersonRef,
  type ProgramTaskView,
  type TaskAwaitingReview,
  type TaskChangeView,
  type TaskCounts,
  type TaskPriority,
  type TaskRow,
  type TaskSource,
  type TaskStatus,
  type TaskSubmissionView,
  type TaskVerdict,
  type TaskView,
} from '@radar/contracts';
import { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { FilesService } from '../files/files.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';

/** The enrollment a task belongs to; resolved and access-checked by the calling workspace. */
export interface TaskOwner {
  enrollmentId: string;
  companyId: string;
  programId: string;
}

export const TASK_RESOURCE_PURPOSE = 'task_resource';
export const TASK_SUBMISSION_PURPOSE = 'task_submission';

const STALE = 'این وظیفه در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.';
const ymd = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
const day = (s: string | null) => (s ? new Date(`${s}T00:00:00Z`) : null);
const strings = (v: Prisma.JsonValue): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

type TaskRowDb = Prisma.TaskGetPayload<{ include: { submissions: true } }>;
type Fields = { title: string; description: string; deliverables: string[]; priority: TaskPriority; dueOn: string | null; assigneeId: string | null; fileIds: string[] };

/**
 * Acceleration › tasks (6.1b, P-43). Public service: the program's predefined tasks, tasks assigned to a company,
 * the company's submissions and the coach's reviews. Callers decide who may act on which enrollment; this service
 * keeps the rules of the task itself (status flow, versions, history) and never reads another module's tables.
 */
@Injectable()
export class TaskService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UserDirectoryService,
    private readonly files: FilesService,
  ) {}

  // ─── Program tasks (admin) ─────────────────────────────────────────────────

  async programTasks(programId: string): Promise<{ tasks: ProgramTaskView[]; version: string }> {
    const rows = await this.prisma.client.programTask.findMany({ where: { programId, archivedAt: null }, orderBy: { position: 'asc' } });
    const all = await this.prisma.client.programTask.findMany({ where: { programId }, select: { updatedAt: true } });
    const version = all.reduce((m, r) => (r.updatedAt.toISOString() > m ? r.updatedAt.toISOString() : m), '');
    const used = await this.prisma.client.task.groupBy({ by: ['programTaskId'], where: { programTaskId: { in: rows.map((r) => r.id) } }, _count: true });
    const usage = new Map(used.map((u) => [u.programTaskId, u._count]));
    return {
      version,
      tasks: rows.map((r) => ({ id: r.id, title: r.title, description: r.description, deliverables: strings(r.deliverables), priority: r.priority as TaskPriority, assigned: usage.get(r.id) ?? 0 })),
    };
  }

  /** Saves the list. Tasks left out are archived, not deleted: assigned tasks keep pointing to them. */
  async saveProgramTasks(programId: string, tasks: { id: string | null; title: string; description: string; deliverables: string[]; priority: TaskPriority }[], version: string) {
    await this.prisma.client.$transaction(async (tx) => {
      const rows = await tx.programTask.findMany({ where: { programId }, select: { id: true, updatedAt: true, archivedAt: true } });
      const current = rows.reduce((m, r) => (r.updatedAt.toISOString() > m ? r.updatedAt.toISOString() : m), '');
      if (current !== version) throw new ConflictException('وظایف این برنامه در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.');
      const live = new Set(rows.filter((r) => !r.archivedAt).map((r) => r.id));
      const kept = new Set(tasks.map((t) => t.id).filter((x): x is string => !!x));
      for (const id of kept) if (!live.has(id)) throw new BadRequestException('یکی از وظایف پیدا نشد. صفحه را دوباره باز کنید.');
      const now = new Date();
      const gone = [...live].filter((id) => !kept.has(id));
      if (gone.length) await tx.programTask.updateMany({ where: { id: { in: gone } }, data: { archivedAt: now, updatedAt: now } });
      for (const [i, t] of tasks.entries()) {
        const data = { position: i, title: t.title, description: t.description, deliverables: t.deliverables, priority: t.priority, updatedAt: now };
        if (t.id) await tx.programTask.update({ where: { id: t.id }, data });
        else await tx.programTask.create({ data: { programId, ...data } });
      }
    });
  }

  async programTask(programId: string, id: string) {
    const r = await this.prisma.client.programTask.findFirst({ where: { id, programId, archivedAt: null } });
    if (!r) throw new BadRequestException({ message: 'این وظیفه‌ی برنامه پیدا نشد.', fields: { programTaskId: 'وظیفه پیدا نشد.' } });
    return r;
  }

  // ─── Views ─────────────────────────────────────────────────────────────────

  private row(t: TaskRowDb, names: Map<string, PersonRef>, today: string): TaskRow {
    const status = t.status as TaskStatus;
    const dueOn = ymd(t.dueOn);
    const last = t.submissions.reduce<Date | null>((m, s) => (!m || s.submittedAt > m ? s.submittedAt : m), null);
    return {
      id: t.id,
      title: t.title,
      source: t.source as TaskSource,
      priority: t.priority as TaskPriority,
      dueOn,
      overdue: taskOverdue(status, dueOn, today),
      status,
      assignee: t.assigneeId ? (names.get(t.assigneeId) ?? null) : null,
      submissions: t.submissions.length,
      lastSubmittedAt: last?.toISOString() ?? null,
      createdAt: t.createdAt.toISOString(),
    };
  }

  private async names(ids: (string | null | undefined)[]): Promise<Map<string, PersonRef>> {
    const basics = await this.users.basics(ids.filter((x): x is string => !!x));
    return new Map([...basics.values()].map((u) => [u.id, { id: u.id, fullName: u.fullName }]));
  }

  async list(owner: Pick<TaskOwner, 'enrollmentId'>): Promise<{ tasks: TaskRow[]; counts: TaskCounts }> {
    const rows = await this.prisma.client.task.findMany({ where: { enrollmentId: owner.enrollmentId }, include: { submissions: { select: { submittedAt: true } } }, orderBy: { createdAt: 'desc' } });
    const names = await this.names(rows.map((r) => r.assigneeId));
    const today = tehranYmd(new Date());
    const tasks = sortTasks(rows.map((r) => this.row(r as TaskRowDb, names, today)));
    return { tasks, counts: countTasks(tasks) };
  }

  /** Tasks of several enrollments at a glance (monitoring list, dashboards). */
  async summaries(enrollmentIds: string[]): Promise<Map<string, { counts: TaskCounts; next: { id: string; title: string; dueOn: string | null } | null }>> {
    if (!enrollmentIds.length) return new Map();
    const rows = await this.prisma.client.task.findMany({ where: { enrollmentId: { in: enrollmentIds } }, select: { id: true, enrollmentId: true, title: true, status: true, dueOn: true, createdAt: true } });
    const today = tehranYmd(new Date());
    const out = new Map<string, { counts: TaskCounts; next: { id: string; title: string; dueOn: string | null } | null }>();
    for (const id of enrollmentIds) {
      const mine = rows.filter((r) => r.enrollmentId === id).map((r) => ({ id: r.id, title: r.title, status: r.status as TaskStatus, dueOn: ymd(r.dueOn), overdue: taskOverdue(r.status as TaskStatus, ymd(r.dueOn), today), createdAt: r.createdAt.toISOString() }));
      const owed = sortTasks(mine.filter((r) => r.status === 'open' || r.status === 'revision'));
      out.set(id, { counts: countTasks(mine), next: owed[0] ? { id: owed[0].id, title: owed[0].title, dueOn: owed[0].dueOn } : null });
    }
    return out;
  }

  /** Newest submissions waiting for review in these programs (companies resolved by the caller). */
  async awaitingReview(programIds: string[], take = 8): Promise<{ items: Omit<TaskAwaitingReview, 'companyName'>[]; total: number }> {
    if (!programIds.length) return { items: [], total: 0 };
    const where = { programId: { in: programIds }, status: 'submitted' };
    const [rows, total] = await Promise.all([
      this.prisma.client.task.findMany({ where, include: { submissions: { orderBy: { number: 'desc' }, take: 1 } }, orderBy: { updatedAt: 'asc' }, take }),
      this.prisma.client.task.count({ where }),
    ]);
    return { total, items: rows.map((t) => ({ kind: 'task' as const, id: t.id, title: t.title, companyId: t.companyId, submittedAt: (t.submissions[0]?.submittedAt ?? t.updatedAt).toISOString(), number: t.submissions[0]?.number ?? 1 })) };
  }

  /**
   * Tasks with a due date in a Tehran-day range, for the calendar (6.3, P-47). Cancelled tasks are left out.
   * `programIds` null = every program; `companyId` narrows to one company.
   */
  async dueBetween(input: { programIds: string[] | null; companyId?: string; from: string; to: string; take?: number }): Promise<{ id: string; title: string; dueOn: string; status: string; companyId: string; programId: string }[]> {
    if (input.programIds && !input.programIds.length) return [];
    const rows = await this.prisma.client.task.findMany({
      where: {
        ...(input.programIds ? { programId: { in: input.programIds } } : {}),
        ...(input.companyId ? { companyId: input.companyId } : {}),
        status: { not: 'cancelled' },
        dueOn: { gte: new Date(`${input.from}T00:00:00Z`), lte: new Date(`${input.to}T00:00:00Z`) },
      },
      select: { id: true, title: true, dueOn: true, status: true, companyId: true, programId: true },
      orderBy: [{ dueOn: 'asc' }, { createdAt: 'asc' }],
      take: input.take ?? 500,
    });
    return rows.map((r) => ({ id: r.id, title: r.title, dueOn: ymd(r.dueOn)!, status: r.status, companyId: r.companyId, programId: r.programId }));
  }

  /** Waiting-for-review count per enrollment. */
  async awaitingByEnrollment(enrollmentIds: string[]): Promise<Map<string, number>> {
    if (!enrollmentIds.length) return new Map();
    const g = await this.prisma.client.task.groupBy({ by: ['enrollmentId'], where: { enrollmentId: { in: enrollmentIds }, status: 'submitted' }, _count: true });
    return new Map(g.map((x) => [x.enrollmentId, x._count]));
  }

  private async load(owner: Pick<TaskOwner, 'enrollmentId'>, taskId: string): Promise<TaskRowDb> {
    const t = await this.prisma.client.task.findFirst({ where: { id: taskId, enrollmentId: owner.enrollmentId }, include: { submissions: { orderBy: { number: 'desc' } } } });
    if (!t) throw new NotFoundException('این وظیفه پیدا نشد.');
    return t;
  }

  async view(owner: TaskOwner, taskId: string): Promise<TaskView> {
    const t = await this.load(owner, taskId);
    const subIds = t.submissions.flatMap((s) => strings(s.fileIds));
    const [names, files] = await Promise.all([
      this.names([t.assigneeId, t.createdById, ...t.submissions.flatMap((s) => [s.submittedById, s.reviewedById])]),
      this.files.owned({ type: 'company', id: owner.companyId }, [...strings(t.fileIds), ...subIds]),
    ]);
    const pick = (ids: string[]): FileMeta[] => ids.map((id) => files.get(id)).filter((f): f is FileMeta => !!f);
    const submissionsList: TaskSubmissionView[] = t.submissions.map((s) => ({
      id: s.id,
      number: s.number,
      note: s.note,
      files: pick(strings(s.fileIds)),
      submittedBy: names.get(s.submittedById) ?? null,
      submittedAt: s.submittedAt.toISOString(),
      review: s.verdict && s.reviewedAt ? { verdict: s.verdict as TaskVerdict, feedback: s.feedback ?? '', by: s.reviewedById ? (names.get(s.reviewedById) ?? null) : null, at: s.reviewedAt.toISOString() } : null,
    }));
    return {
      ...this.row(t, names, tehranYmd(new Date())),
      description: t.description,
      deliverables: strings(t.deliverables),
      createdBy: names.get(t.createdById) ?? null,
      resources: pick(strings(t.fileIds)),
      submissionsList,
      completedAt: t.completedAt?.toISOString() ?? null,
      closedNote: t.closedNote,
      updatedAt: t.updatedAt.toISOString(),
    };
  }

  async changes(owner: TaskOwner, taskId: string): Promise<TaskChangeView[]> {
    await this.load(owner, taskId);
    const rows = await this.prisma.client.taskEvent.findMany({ where: { taskId }, orderBy: { at: 'desc' }, take: 100 });
    const names = await this.names(rows.map((r) => r.actorId));
    return rows.map((r) => ({ id: r.id, summary: r.summary, reason: r.reason, by: r.actorId ? (names.get(r.actorId) ?? null) : null, at: r.at.toISOString() }));
  }

  /** Whether a file belongs to a task of this enrollment (resource or submission), for downloads. */
  async openFile(owner: TaskOwner, taskId: string, fileId: string) {
    const t = await this.load(owner, taskId);
    const ids = new Set([...strings(t.fileIds), ...t.submissions.flatMap((s) => strings(s.fileIds))]);
    if (!ids.has(fileId)) throw new NotFoundException('فایل پیدا نشد.');
    return this.files.open({ type: 'company', id: owner.companyId }, fileId);
  }

  /** Task ids (with titles) that files are linked to, for the company's documents page. */
  async titlesOfLinked(links: { type: string; id: string }[]): Promise<Map<string, { taskId: string; title: string }>> {
    const taskIds = links.filter((l) => l.type === 'task').map((l) => l.id);
    const subIds = links.filter((l) => l.type === 'task_submission').map((l) => l.id);
    const [tasks, subs] = await Promise.all([
      taskIds.length ? this.prisma.client.task.findMany({ where: { id: { in: taskIds } }, select: { id: true, title: true } }) : [],
      subIds.length ? this.prisma.client.taskSubmission.findMany({ where: { id: { in: subIds } }, select: { id: true, task: { select: { id: true, title: true } } } }) : [],
    ]);
    const out = new Map<string, { taskId: string; title: string }>();
    for (const t of tasks) out.set(t.id, { taskId: t.id, title: t.title });
    for (const s of subs) out.set(s.id, { taskId: s.task.id, title: s.task.title });
    return out;
  }

  // ─── Coach actions ─────────────────────────────────────────────────────────

  private async event(tx: Prisma.TransactionClient, taskId: string, actorId: string, kind: string, summary: string, extra: { reason?: string | null; before?: unknown; after?: unknown } = {}) {
    await tx.taskEvent.create({
      data: { taskId, actorId, kind, summary, reason: extra.reason || null, before: (extra.before ?? undefined) as Prisma.InputJsonValue | undefined, after: (extra.after ?? undefined) as Prisma.InputJsonValue | undefined },
    });
  }

  private async checkFiles(owner: TaskOwner, ids: string[], purpose: string) {
    const owned = await this.files.owned({ type: 'company', id: owner.companyId }, ids, purpose);
    if (owned.size !== new Set(ids).size) throw new BadRequestException({ message: 'یکی از فایل‌ها پیدا نشد؛ دوباره بارگذاری کنید.', fields: { files: 'فایل پیدا نشد.' } });
  }

  async storeFile(owner: TaskOwner, purpose: typeof TASK_RESOURCE_PURPOSE | typeof TASK_SUBMISSION_PURPOSE, input: { name: string; body: Buffer; actorId: string }): Promise<FileMeta> {
    return this.files.store({ owner: { type: 'company', id: owner.companyId }, purpose, name: input.name, body: input.body, kinds: COMPANY_DOC_KINDS, maxMb: COMPANY_DOC_MAX_MB, actorId: input.actorId });
  }

  async create(actorId: string, owner: TaskOwner, input: Fields & { programTaskId: string | null }): Promise<string> {
    if (input.programTaskId) await this.programTask(owner.programId, input.programTaskId);
    await this.checkFiles(owner, input.fileIds, TASK_RESOURCE_PURPOSE);
    return this.prisma.client.$transaction(async (tx) => {
      const t = await tx.task.create({
        data: {
          enrollmentId: owner.enrollmentId,
          companyId: owner.companyId,
          programId: owner.programId,
          source: input.programTaskId ? 'program' : 'coach',
          programTaskId: input.programTaskId,
          title: input.title,
          description: input.description,
          deliverables: input.deliverables,
          priority: input.priority,
          dueOn: day(input.dueOn),
          assigneeId: input.assigneeId,
          fileIds: input.fileIds,
          createdById: actorId,
        },
      });
      await this.files.link(tx, { type: 'company', id: owner.companyId }, input.fileIds, { type: 'task', id: t.id });
      await this.event(tx, t.id, actorId, 'created', `وظیفه‌ی «${t.title}» محول شد`, { after: { ...input } });
      return t.id;
    });
  }

  async update(actorId: string, owner: TaskOwner, taskId: string, input: Fields & { reason: string; version: string }): Promise<string> {
    const t = await this.load(owner, taskId);
    if (t.status === 'done' || t.status === 'cancelled') throw new ConflictException({ message: 'وظیفه‌ی بسته‌شده ویرایش نمی‌شود.', code: 'closed' });
    if (t.updatedAt.toISOString() !== input.version) throw new ConflictException({ message: STALE, code: 'stale' });
    const dueChanged = ymd(t.dueOn) !== input.dueOn;
    if (dueChanged && t.dueOn && input.reason.length < 5) throw new BadRequestException({ message: 'تغییر مهلت بدون دلیل ثبت نمی‌شود.', fields: { reason: 'دلیل تغییر مهلت را بنویسید.' } });
    const kept = strings(t.fileIds);
    const added = input.fileIds.filter((id) => !kept.includes(id));
    await this.checkFiles(owner, added, TASK_RESOURCE_PURPOSE);
    const before = { title: t.title, description: t.description, deliverables: strings(t.deliverables), priority: t.priority, dueOn: ymd(t.dueOn), assigneeId: t.assigneeId, fileIds: kept };
    const after = { title: input.title, description: input.description, deliverables: input.deliverables, priority: input.priority, dueOn: input.dueOn, assigneeId: input.assigneeId, fileIds: input.fileIds };
    const parts: string[] = [];
    if (before.title !== after.title || before.description !== after.description || JSON.stringify(before.deliverables) !== JSON.stringify(after.deliverables)) parts.push('شرح');
    if (dueChanged) parts.push(input.dueOn ? 'مهلت' : 'مهلت (برداشته شد)');
    if (before.priority !== after.priority) parts.push(`اولویت به «${TASK_PRIORITY_LABELS[input.priority]}»`);
    if (before.assigneeId !== after.assigneeId) parts.push('مسئول');
    if (JSON.stringify(before.fileIds) !== JSON.stringify(after.fileIds)) parts.push('پیوست‌ها');
    if (!parts.length) return t.title;
    await this.prisma.client.$transaction(async (tx) => {
      const { count } = await tx.task.updateMany({
        where: { id: t.id, updatedAt: t.updatedAt },
        data: { title: input.title, description: input.description, deliverables: input.deliverables, priority: input.priority, dueOn: day(input.dueOn), assigneeId: input.assigneeId, fileIds: input.fileIds },
      });
      if (!count) throw new ConflictException({ message: STALE, code: 'stale' });
      await this.files.link(tx, { type: 'company', id: owner.companyId }, added, { type: 'task', id: t.id });
      await this.event(tx, t.id, actorId, 'updated', `ویرایش: ${parts.join('، ')}`, { reason: input.reason, before, after });
    });
    return t.title;
  }

  async review(actorId: string, owner: TaskOwner, taskId: string, input: { submissionId: string; verdict: TaskVerdict; feedback: string }): Promise<{ title: string; number: number }> {
    const t = await this.load(owner, taskId);
    const s = t.submissions.find((x) => x.id === input.submissionId);
    if (!s) throw new NotFoundException('این ارسال پیدا نشد.');
    if (t.status !== 'submitted' || s.verdict || s.number !== t.submissions[0]?.number) throw new ConflictException({ message: 'این ارسال منتظر بررسی نیست.', code: 'not_submitted' });
    await this.prisma.client.$transaction(async (tx) => {
      const now = new Date();
      const { count } = await tx.taskSubmission.updateMany({ where: { id: s.id, verdict: null }, data: { verdict: input.verdict, feedback: input.feedback || null, reviewedById: actorId, reviewedAt: now } });
      if (!count) throw new ConflictException({ message: 'این ارسال در این فاصله بررسی شده است.', code: 'stale' });
      await tx.task.update({ where: { id: t.id }, data: input.verdict === 'accepted' ? { status: 'done', completedAt: now } : { status: 'revision' } });
      await this.event(tx, t.id, actorId, `review.${input.verdict}`, input.verdict === 'accepted' ? `ارسال ${s.number.toLocaleString('fa-IR')} پذیرفته شد و وظیفه انجام شد` : `برای ارسال ${s.number.toLocaleString('fa-IR')} درخواست اصلاح شد`);
    });
    return { title: t.title, number: s.number };
  }

  /** The coach closes a task: done without (further) work, or cancelled. Both need a reason the company sees. */
  async close(actorId: string, owner: TaskOwner, taskId: string, to: 'done' | 'cancelled', reason: string): Promise<string> {
    const t = await this.load(owner, taskId);
    if (t.status === 'done' || t.status === 'cancelled') throw new ConflictException({ message: 'این وظیفه بسته شده است.', code: 'closed' });
    if (to === 'done' && t.status === 'submitted') throw new ConflictException({ message: 'یک ارسال منتظر بررسی است؛ اول آن را بررسی کنید.', code: 'pending_review' });
    await this.prisma.client.$transaction(async (tx) => {
      const { count } = await tx.task.updateMany({ where: { id: t.id, status: t.status }, data: { status: to, closedNote: reason, completedAt: to === 'done' ? new Date() : null } });
      if (!count) throw new ConflictException({ message: STALE, code: 'stale' });
      await this.event(tx, t.id, actorId, to === 'done' ? 'completed' : 'cancelled', to === 'done' ? 'وظیفه انجام‌شده علامت خورد' : 'وظیفه لغو شد', { reason });
    });
    return t.title;
  }

  // ─── Company ───────────────────────────────────────────────────────────────

  async submit(actorId: string, owner: TaskOwner, taskId: string, input: { note: string; fileIds: string[] }): Promise<{ title: string; number: number }> {
    const t = await this.load(owner, taskId);
    if (t.status !== 'open' && t.status !== 'revision') throw new ConflictException({ message: t.status === 'submitted' ? 'کار شما ارسال شده و منتظر بررسی کوچ است.' : 'این وظیفه بسته شده است.', code: 'not_open' });
    await this.checkFiles(owner, input.fileIds, TASK_SUBMISSION_PURPOSE);
    const number = (t.submissions[0]?.number ?? 0) + 1;
    await this.prisma.client.$transaction(async (tx) => {
      const { count } = await tx.task.updateMany({ where: { id: t.id, status: t.status }, data: { status: 'submitted' } });
      if (!count) throw new ConflictException({ message: STALE, code: 'stale' });
      const s = await tx.taskSubmission.create({ data: { taskId: t.id, number, note: input.note, fileIds: input.fileIds, submittedById: actorId } });
      await this.files.link(tx, { type: 'company', id: owner.companyId }, input.fileIds, { type: 'task_submission', id: s.id });
      await this.event(tx, t.id, actorId, 'submitted', number === 1 ? 'شرکت کار را ارسال کرد' : `شرکت نسخه‌ی اصلاح‌شده (ارسال ${number.toLocaleString('fa-IR')}) را فرستاد`);
    });
    return { title: t.title, number };
  }
}
