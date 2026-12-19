import { z } from 'zod';
import type { PersonRef } from './admin-programs.js';
import { YMD } from './jalali.js';
import { MEETING_ACTION_OWNER_LABELS, MEETING_ACTION_OWNERS, MEETING_ACTION_STATUSES, MEETING_ACTION_STATUS_LABELS, type MeetingActionOwner, type MeetingActionStatus } from './meeting-records.js';
import type { RoadmapProgress } from './roadmap.js';
import type { ReportCounts } from './reports.js';
import type { TaskCounts } from './tasks.js';

/**
 * Performance monitoring, issues and corrective actions in the coach's Monitoring & Progress (6.5c, P-55; Coach §3.4 E–F).
 * Indicators come only from the program's own data (no invented metrics). Issues and their corrective actions are
 * internal to the coaching team and admins: the company does not see them (risks included).
 */

export const ISSUE_LIMITS = { titleMin: 3, titleMax: 200, descriptionMax: 4000, resolutionMin: 5, resolutionMax: 2000, actionTitleMin: 3, actionTitleMax: 300, actionsMax: 20 } as const;
const fa = (n: number) => n.toLocaleString('fa-IR');
const L = ISSUE_LIMITS;
const stamp = z.iso.datetime({ offset: true });
const optionalYmd = z.union([z.string().regex(YMD, 'تاریخ معتبر نیست.'), z.literal(''), z.null()]).optional().transform((v) => (v ? v : null));
const optionalId = z.union([z.uuid(), z.literal(''), z.null()]).optional().transform((v) => (v ? v : null));

/** The four kinds Coach §3.4 F names. */
export const ISSUE_KINDS = ['execution', 'delay', 'barrier', 'risk'] as const;
export type IssueKind = (typeof ISSUE_KINDS)[number];
export const ISSUE_KIND_LABELS: Record<IssueKind, string> = { execution: 'مشکل اجرایی', delay: 'تأخیر', barrier: 'مانع عملیاتی', risk: 'ریسک' };

export const ISSUE_SEVERITIES = ['low', 'medium', 'high'] as const;
export type IssueSeverity = (typeof ISSUE_SEVERITIES)[number];
export const ISSUE_SEVERITY_LABELS: Record<IssueSeverity, string> = { low: 'کم', medium: 'متوسط', high: 'زیاد' };

export const ISSUE_STATUSES = ['open', 'resolved'] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];
export const ISSUE_STATUS_LABELS: Record<IssueStatus, string> = { open: 'باز', resolved: 'حل شد' };

export const CORRECTIVE_OWNERS = MEETING_ACTION_OWNERS;
export const CORRECTIVE_OWNER_LABELS = MEETING_ACTION_OWNER_LABELS;
export const CORRECTIVE_STATUSES = MEETING_ACTION_STATUSES;
export const CORRECTIVE_STATUS_LABELS = MEETING_ACTION_STATUS_LABELS;

const issueFields = {
  kind: z.enum(ISSUE_KINDS, 'نوع مشکل را انتخاب کنید.'),
  severity: z.enum(ISSUE_SEVERITIES, 'شدت را انتخاب کنید.'),
  title: z.string().trim().min(L.titleMin, `عنوان دست‌کم ${fa(L.titleMin)} نویسه است.`).max(L.titleMax, `عنوان حداکثر ${fa(L.titleMax)} نویسه است.`),
  description: z.string().trim().max(L.descriptionMax, `شرح حداکثر ${fa(L.descriptionMax)} نویسه است.`).optional().default(''),
};

export const correctiveActionInputSchema = z.object({
  title: z.string().trim().min(L.actionTitleMin, `شرح اقدام دست‌کم ${fa(L.actionTitleMin)} نویسه است.`).max(L.actionTitleMax, `شرح اقدام حداکثر ${fa(L.actionTitleMax)} نویسه است.`),
  owner: z.enum(CORRECTIVE_OWNERS, 'مسئول را انتخاب کنید.'),
  /** A member of the company (owner company) or a coach of the program (owner team); empty = the side as a whole. */
  ownerUserId: optionalId,
  dueOn: optionalYmd,
});
export type CorrectiveActionInput = z.output<typeof correctiveActionInputSchema>;

export const issueCreateSchema = z.object({
  ...issueFields,
  actions: z.array(correctiveActionInputSchema).max(L.actionsMax, `حداکثر ${fa(L.actionsMax)} اقدام.`).optional().default([]),
});
export type IssueCreateInput = z.input<typeof issueCreateSchema>;
export const issueUpdateSchema = z.object({ ...issueFields, expectedUpdatedAt: stamp });
export const issueResolveSchema = z.object({
  resolution: z.string().trim().min(L.resolutionMin, `نتیجه را دست‌کم در ${fa(L.resolutionMin)} نویسه بنویسید.`).max(L.resolutionMax, `نتیجه حداکثر ${fa(L.resolutionMax)} نویسه است.`),
  expectedUpdatedAt: stamp,
});
export const issueReopenSchema = z.object({ expectedUpdatedAt: stamp });
export const correctiveStatusSchema = z.object({ status: z.enum(CORRECTIVE_STATUSES) });

export interface CorrectiveActionView {
  id: string;
  title: string;
  owner: MeetingActionOwner;
  ownerUser: PersonRef | null;
  dueOn: string | null;
  status: MeetingActionStatus;
  overdue: boolean;
  doneAt: string | null;
  by: PersonRef | null;
}

export interface IssueView {
  id: string;
  kind: IssueKind;
  severity: IssueSeverity;
  status: IssueStatus;
  title: string;
  description: string;
  resolution: string | null;
  resolvedAt: string | null;
  resolvedBy: PersonRef | null;
  createdBy: PersonRef | null;
  createdAt: string;
  updatedAt: string;
  actions: CorrectiveActionView[];
}

/** Coach §3.4 E: indicators from the program's own data. */
export interface PerformanceIndicators {
  roadmap: RoadmapProgress | null;
  tasks: TaskCounts | null;
  /** Done of all tasks that were not cancelled; null without tasks. */
  taskCompletion: number | null;
  reports: ReportCounts | null;
  learning: { done: number; lessons: number };
  /** Overdue milestones, tasks, reports and corrective actions together. */
  delayed: number;
  openIssues: number;
  highIssues: number;
}

export interface CoachIssuesView {
  companyId: string;
  companyName: string;
  programTitle: string;
  graduated: boolean;
  editable: boolean;
  indicators: PerformanceIndicators;
  issues: IssueView[];
  people: { company: PersonRef[]; team: PersonRef[] };
}

export function correctiveOverdue(status: MeetingActionStatus, dueOn: string | null, today: string): boolean {
  return status === 'open' && !!dueOn && dueOn < today;
}

// ─── Admin view (7.3d2, P-66) ─────────────────────────────────────────────────

export const ADMIN_ISSUES_PAGE_SIZE = 20;
export const adminIssueQuerySchema = z.object({
  status: z.enum(['open', 'resolved', 'all']).optional().default('open').catch('open'),
  severity: z.enum(ISSUE_SEVERITIES).optional().catch(undefined),
  kind: z.enum(ISSUE_KINDS).optional().catch(undefined),
  program: z.uuid().optional().catch(undefined),
  /** Only issues with overdue open corrective actions. */
  overdue: z.enum(['1']).optional().catch(undefined),
  q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional().default(1).catch(1),
});
export type AdminIssueQuery = z.output<typeof adminIssueQuerySchema>;

export interface AdminIssueRow extends IssueView {
  company: { id: string; name: string };
  program: { id: string; title: string };
}

export interface AdminIssuesView {
  rows: AdminIssueRow[];
  total: number;
  page: number;
  pageSize: number;
  counts: { open: number; high: number; overdueActions: number; resolved30: number };
  programs: { id: string; title: string }[];
}
