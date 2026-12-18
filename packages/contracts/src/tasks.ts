import { z } from 'zod';
import type { PersonRef } from './admin-programs.js';
import type { FileMeta } from './files.js';
import { YMD } from './jalali.js';

/**
 * Acceleration tasks (6.1b, P-43). An admin keeps a list of predefined tasks for a program (Admin spec §4.3 D);
 * a coach assigns one of them, or a task of their own, to a participant company or one of its members (Coach
 * spec §3.4 C). The company sends its work with files; the coach accepts it or asks for a revision, and every
 * submission stays in the history (Company spec §13.4 A, C). Admission requests are a different workflow
 * (info requests and conditions, 5.2/5.5): they are only listed here for an applicant, never turned into tasks.
 */

export const TASK_MAX_FILES = 10;
export const PROGRAM_TASKS_MAX = 40;

export const TASK_PRIORITIES = ['low', 'normal', 'high'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];
export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = { low: 'کم', normal: 'عادی', high: 'زیاد' };

export const TASK_STATUSES = ['open', 'submitted', 'revision', 'done', 'cancelled'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
/** Labels as the company reads them. */
export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  open: 'برای انجام',
  submitted: 'در انتظار بررسی',
  revision: 'نیاز به اصلاح',
  done: 'انجام شد',
  cancelled: 'لغو شد',
};

export type TaskSource = 'program' | 'coach';
export const TASK_SOURCE_LABELS: Record<TaskSource, string> = { program: 'وظیفه‌ی برنامه', coach: 'وظیفه‌ی کوچ' };

export const TASK_VERDICTS = ['accepted', 'revision'] as const;
export type TaskVerdict = (typeof TASK_VERDICTS)[number];
export const TASK_VERDICT_LABELS: Record<TaskVerdict, string> = { accepted: 'پذیرفته شد', revision: 'نیاز به اصلاح' };

const text = (label: string, min: number, max: number) =>
  z.string().trim().min(min, `${label} دست‌کم ${min} نویسه است.`).max(max, `${label} حداکثر ${max} نویسه است.`);
const optionalText = (label: string, max: number) => z.string().trim().max(max, `${label} حداکثر ${max} نویسه است.`).optional().default('');
const deliverables = z
  .array(z.string().trim().max(300, 'هر تحویلی حداکثر ۳۰۰ نویسه است.'))
  .max(10, 'حداکثر ۱۰ تحویلی.')
  .optional()
  .default([])
  .transform((xs) => xs.filter((x) => x.length > 0));
const optionalYmd = z.union([z.string().regex(YMD, 'تاریخ معتبر نیست.'), z.literal(''), z.null()]).optional().transform((v) => (v ? v : null));
const optionalId = z.union([z.uuid(), z.literal(''), z.null()]).optional().transform((v) => (v ? v : null));
const fileIds = z.array(z.uuid()).max(TASK_MAX_FILES, `حداکثر ${TASK_MAX_FILES} فایل.`).optional().default([]);

// ─── Program tasks (admin) ───────────────────────────────────────────────────

export const programTaskSchema = z.object({
  /** Missing for a new task; kept for an existing one so tasks already assigned still point to it. */
  id: optionalId,
  title: text('عنوان وظیفه', 3, 160),
  description: optionalText('شرح وظیفه', 3000),
  deliverables,
  priority: z.enum(TASK_PRIORITIES).optional().default('normal'),
});
export const programTasksSchema = z.object({
  tasks: z.array(programTaskSchema).max(PROGRAM_TASKS_MAX, `حداکثر ${PROGRAM_TASKS_MAX} وظیفه.`),
  version: z.string().max(40),
});
export type ProgramTaskInput = z.input<typeof programTaskSchema>;
export type ProgramTasksInput = z.input<typeof programTasksSchema>;

export interface ProgramTaskView {
  id: string;
  title: string;
  description: string;
  deliverables: string[];
  priority: TaskPriority;
  /** Times a coach has assigned it to a company. */
  assigned: number;
}
export interface ProgramTasksView {
  programId: string;
  programTitle: string;
  editable: boolean;
  version: string;
  tasks: ProgramTaskView[];
}

// ─── Coach: assign and manage ────────────────────────────────────────────────

const taskFields = {
  title: text('عنوان وظیفه', 3, 160),
  description: text('شرح وظیفه', 10, 4000),
  deliverables,
  priority: z.enum(TASK_PRIORITIES).optional().default('normal'),
  dueOn: optionalYmd,
  /** A member of the company; empty = the whole company. */
  assigneeId: optionalId,
};
export const taskCreateSchema = z.object({
  ...taskFields,
  /** The predefined program task it was assigned from; empty for the coach's own task. */
  programTaskId: optionalId,
  fileIds,
});
export const taskUpdateSchema = z
  .object({
    ...taskFields,
    fileIds,
    reason: z.string().trim().max(500, 'دلیل حداکثر ۵۰۰ نویسه است.').optional().default(''),
    /** The task's updatedAt the edit was based on. */
    version: z.string().max(40),
    /** Due date before the edit, to require a reason when it changes. */
    previousDueOn: optionalYmd,
  })
  .refine((v) => v.dueOn === v.previousDueOn || v.previousDueOn === null || v.reason.length >= 5, {
    message: 'تغییر مهلت بدون دلیل ثبت نمی‌شود (دست‌کم ۵ نویسه).',
    path: ['reason'],
  });
export const taskReviewSchema = z
  .object({
    submissionId: z.uuid(),
    verdict: z.enum(TASK_VERDICTS),
    feedback: z.string().trim().max(3000, 'بازخورد حداکثر ۳۰۰۰ نویسه است.').optional().default(''),
  })
  .refine((v) => v.verdict !== 'revision' || v.feedback.length >= 10, { message: 'بنویسید شرکت چه چیزی را اصلاح کند (دست‌کم ۱۰ نویسه).', path: ['feedback'] });
export const taskCloseSchema = z.object({
  reason: text('دلیل', 5, 500),
});
export type TaskCreateInput = z.input<typeof taskCreateSchema>;
export type TaskUpdateInput = z.input<typeof taskUpdateSchema>;
export type TaskReviewInput = z.input<typeof taskReviewSchema>;

// ─── Company: submit ─────────────────────────────────────────────────────────

export const taskSubmitSchema = z.object({
  note: text('توضیح', 10, 4000),
  fileIds,
});
export type TaskSubmitInput = z.input<typeof taskSubmitSchema>;

// ─── Views ───────────────────────────────────────────────────────────────────

export interface TaskSubmissionView {
  id: string;
  number: number;
  note: string;
  files: FileMeta[];
  submittedBy: PersonRef | null;
  submittedAt: string;
  review: { verdict: TaskVerdict; feedback: string; by: PersonRef | null; at: string } | null;
}

export interface TaskRow {
  id: string;
  title: string;
  source: TaskSource;
  priority: TaskPriority;
  dueOn: string | null;
  /** Past its due date (Tehran day) while still waiting for the company. */
  overdue: boolean;
  status: TaskStatus;
  assignee: PersonRef | null;
  submissions: number;
  lastSubmittedAt: string | null;
  createdAt: string;
}

export interface TaskView extends TaskRow {
  description: string;
  deliverables: string[];
  createdBy: PersonRef | null;
  resources: FileMeta[];
  submissionsList: TaskSubmissionView[];
  completedAt: string | null;
  /** Why the coach closed it without (accepted) work, or cancelled it. */
  closedNote: string | null;
  updatedAt: string;
}

export interface TaskCounts {
  open: number;
  submitted: number;
  revision: number;
  done: number;
  cancelled: number;
  overdue: number;
}

/** Applicant (Level 2): the admission work it still has, from the admission workflow itself (P-43). */
export interface AdmissionWorkItem {
  kind: 'request' | 'condition';
  id: string;
  title: string;
  status: string;
  /** Still waiting for the company. */
  open: boolean;
  at: string | null;
  href: string;
}

/** Company › «وظایف و گزارش‌دهی». */
export interface CompanyTasksView {
  /** admission: applicant (admission work only); active: participant; archived: graduated (read-only). */
  state: 'admission' | 'active' | 'archived';
  programTitle: string | null;
  tasks: TaskRow[];
  counts: TaskCounts;
  admission: AdmissionWorkItem[];
  youId: string;
}

export interface CompanyTaskDetail extends TaskView {
  /** The signed-in member may send work now (participant, task open or waiting for revision). */
  canSubmit: boolean;
  programTitle: string;
}

export interface TaskChangeView {
  id: string;
  summary: string;
  reason: string | null;
  by: PersonRef | null;
  at: string;
}

/** Coach › one company › tasks. */
export interface StaffTasksView {
  companyId: string;
  companyName: string;
  programId: string;
  programTitle: string;
  graduated: boolean;
  editable: boolean;
  tasks: TaskRow[];
  counts: TaskCounts;
  programTasks: ProgramTaskView[];
  members: PersonRef[];
}

export interface StaffTaskDetail extends TaskView {
  companyId: string;
  companyName: string;
  programTitle: string;
  editable: boolean;
  members: PersonRef[];
  changes: TaskChangeView[];
}

/** A task or report submission waiting for a coach (coach dashboard and monitoring list). */
export interface TaskAwaitingReview {
  kind: 'task' | 'report';
  /** Task id, or the report key (activity~due day). */
  id: string;
  title: string;
  companyId: string;
  companyName: string;
  submittedAt: string;
  number: number;
}

export function emptyTaskCounts(): TaskCounts {
  return { open: 0, submitted: 0, revision: 0, done: 0, cancelled: 0, overdue: 0 };
}

export function countTasks(rows: Pick<TaskRow, 'status' | 'overdue'>[]): TaskCounts {
  const c = emptyTaskCounts();
  for (const r of rows) {
    c[r.status] += 1;
    if (r.overdue) c.overdue += 1;
  }
  return c;
}

/** A task is overdue when its due day (Tehran) has passed and the company still owes work. */
export function taskOverdue(status: TaskStatus, dueOn: string | null, today: string): boolean {
  return !!dueOn && dueOn < today && (status === 'open' || status === 'revision');
}

/** Work the company owes first: revision, overdue, open by due date; then waiting, done, cancelled. */
export function sortTasks<T extends Pick<TaskRow, 'status' | 'dueOn' | 'overdue' | 'createdAt'>>(rows: T[]): T[] {
  const rank: Record<TaskStatus, number> = { revision: 0, open: 1, submitted: 2, done: 3, cancelled: 4 };
  return [...rows].sort(
    (a, b) =>
      rank[a.status] - rank[b.status] ||
      Number(b.overdue) - Number(a.overdue) ||
      (a.dueOn ?? '9999').localeCompare(b.dueOn ?? '9999') ||
      b.createdAt.localeCompare(a.createdAt),
  );
}

/** Oldest-first merge of the task and report review queues. */
export function mergeReviewQueues(a: { items: TaskAwaitingReview[]; total: number }, b: { items: TaskAwaitingReview[]; total: number }, take: number) {
  return { total: a.total + b.total, items: [...a.items, ...b.items].sort((x, y) => x.submittedAt.localeCompare(y.submittedAt)).slice(0, take) };
}
