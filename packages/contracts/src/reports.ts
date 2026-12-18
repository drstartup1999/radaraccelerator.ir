import { z } from 'zod';
import type { PersonRef } from './admin-programs.js';
import type { StageFormChoice } from './admission.js';
import type { FileMeta } from './files.js';
import type { Answers, FormDefinition } from './forms.js';
import { isValidJalali, jalaliMonthLength, jalaliToYmd, ymdToJalali, YMD } from './jalali.js';

/**
 * Periodic company reports (6.1c, P-44). The admin defines the program's reporting activities (Admin spec §4.6):
 * the company-report form, who submits, the deadline or the recurring schedule, and the reminder settings. Each
 * participant company fills the form for every period (Company spec §13.4 B); a coach reads it, asks for a
 * revision or records the final outcome (Coach spec §3.4 D). Every submission is frozen and kept in the history.
 */

export const REPORT_ACTIVITIES_MAX = 20;
export const REPORT_PERIODS_MAX = 60;

export const REPORT_SUBMITTERS = ['any', 'owner'] as const;
export type ReportSubmitter = (typeof REPORT_SUBMITTERS)[number];
export const REPORT_SUBMITTER_LABELS: Record<ReportSubmitter, string> = { any: 'هر عضو شرکت', owner: 'فقط مالک حساب شرکت' };

export const REPORT_EVERY = ['week', 'month', 'quarter'] as const;
export type ReportEvery = (typeof REPORT_EVERY)[number];
export const REPORT_EVERY_LABELS: Record<ReportEvery, string> = { week: 'هفتگی', month: 'ماهانه (ماه شمسی)', quarter: 'فصلی (سه ماه شمسی)' };

/** not_started: nothing saved yet for the period. */
export const REPORT_STATUSES = ['not_started', 'draft', 'submitted', 'revision', 'accepted'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  not_started: 'ارسال نشده',
  draft: 'پیش‌نویس',
  submitted: 'در انتظار بررسی',
  revision: 'نیاز به اصلاح',
  accepted: 'تأیید شد',
};

export const REPORT_VERDICTS = ['accepted', 'revision'] as const;
export type ReportVerdict = (typeof REPORT_VERDICTS)[number];
export const REPORT_VERDICT_LABELS: Record<ReportVerdict, string> = { accepted: 'تأیید نهایی', revision: 'نیاز به اصلاح' };

const ymd = z.string().regex(YMD, 'تاریخ معتبر نیست.');
const optionalYmd = z.union([ymd, z.literal(''), z.null()]).optional().transform((v) => (v ? v : null));
const optionalId = z.union([z.uuid(), z.literal(''), z.null()]).optional().transform((v) => (v ? v : null));

// ─── Schedule ────────────────────────────────────────────────────────────────

export const reportScheduleSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('once'), dueOn: ymd }),
  z.object({ kind: z.literal('recurring'), firstDueOn: ymd, every: z.enum(REPORT_EVERY), endOn: ymd }),
]);
export type ReportSchedule = z.infer<typeof reportScheduleSchema>;

const addDays = (s: string, days: number) => new Date(Date.parse(`${s}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
/** Adds Jalali months, keeping the day of month (clamped to the month's length). */
function addJalaliMonths(s: string, months: number): string {
  const j = ymdToJalali(s);
  const total = j.jm - 1 + months;
  const jy = j.jy + Math.floor(total / 12);
  const jm = (total % 12) + 1;
  const jd = Math.min(j.jd, jalaliMonthLength(jy, jm));
  return isValidJalali({ jy, jm, jd }) ? jalaliToYmd({ jy, jm, jd }) : s;
}

/** Due days of every period, in order. A one-off report has one period; a recurring one stops at its end day. */
export function reportPeriods(s: ReportSchedule): string[] {
  if (s.kind === 'once') return [s.dueOn];
  const out: string[] = [];
  for (let i = 0; i < REPORT_PERIODS_MAX + 1; i++) {
    const d = s.every === 'week' ? addDays(s.firstDueOn, 7 * i) : addJalaliMonths(s.firstDueOn, (s.every === 'month' ? 1 : 3) * i);
    if (d > s.endOn) break;
    out.push(d);
  }
  return out;
}

// ─── Reminders (Admin spec §4.6) ─────────────────────────────────────────────

export const reportRemindersSchema = z
  .object({
    enabled: z.boolean(),
    /** First reminder this many days before the due day (0 = on the day). */
    daysBefore: z.number().int().min(0, 'از ۰ تا ۳۰ روز.').max(30, 'از ۰ تا ۳۰ روز.'),
    repeat: z.boolean(),
    intervalDays: z.number().int().min(1, 'از ۱ تا ۳۰ روز.').max(30, 'از ۱ تا ۳۰ روز.'),
    /** Reminders in all, the first included. */
    count: z.number().int().min(1, 'از ۱ تا ۱۰ بار.').max(10, 'از ۱ تا ۱۰ بار.'),
    notifyCoachOverdue: z.boolean(),
    /** Reminders always stop once the report is sent; they also stop after this day when set. */
    stopOn: optionalYmd,
  })
  .transform((r) => (r.repeat ? r : { ...r, count: 1 }));
export type ReportReminders = z.output<typeof reportRemindersSchema>;
export const DEFAULT_REPORT_REMINDERS: ReportReminders = { enabled: true, daysBefore: 3, repeat: true, intervalDays: 2, count: 3, notifyCoachOverdue: true, stopOn: null };

/** Days (before the due day; negative = after it) on which a period's reminders go out. */
export function reminderOffsets(r: ReportReminders): number[] {
  if (!r.enabled) return [];
  return Array.from({ length: r.repeat ? r.count : 1 }, (_, i) => r.daysBefore - i * r.intervalDays);
}

// ─── Admin: reporting activities ─────────────────────────────────────────────

export const reportActivitySchema = z
  .object({
    id: optionalId,
    title: z.string().trim().min(3, 'عنوان دست‌کم ۳ نویسه است.').max(120, 'عنوان حداکثر ۱۲۰ نویسه است.'),
    description: z.string().trim().max(1500, 'توضیح حداکثر ۱۵۰۰ نویسه است.').optional().default(''),
    /** A published version of a «گزارش شرکت» form. */
    formVersionId: z.uuid('فرم گزارش را انتخاب کنید.'),
    submitter: z.enum(REPORT_SUBMITTERS),
    schedule: reportScheduleSchema,
    reminders: reportRemindersSchema,
  })
  .superRefine((a, ctx) => {
    if (a.schedule.kind === 'recurring') {
      if (a.schedule.endOn <= a.schedule.firstDueOn) ctx.addIssue({ code: 'custom', path: ['schedule', 'endOn'], message: 'پایان باید بعد از اولین مهلت باشد.' });
      else if (reportPeriods(a.schedule).length > REPORT_PERIODS_MAX) ctx.addIssue({ code: 'custom', path: ['schedule', 'endOn'], message: `حداکثر ${REPORT_PERIODS_MAX} دوره؛ پایان را نزدیک‌تر بگذارید.` });
    }
  });
export const programReportsSchema = z.object({
  activities: z.array(reportActivitySchema).max(REPORT_ACTIVITIES_MAX, `حداکثر ${REPORT_ACTIVITIES_MAX} گزارش.`),
  version: z.string().max(40),
});
export type ReportActivityInput = z.input<typeof reportActivitySchema>;
export type ProgramReportsInput = z.input<typeof programReportsSchema>;

export interface ReportActivityView {
  id: string;
  title: string;
  description: string;
  formVersionId: string;
  /** The form's template and version (null if the version is gone). */
  form: { templateId: string; name: string; number: number; latestNumber: number; latestVersionId: string } | null;
  submitter: ReportSubmitter;
  schedule: ReportSchedule;
  reminders: ReportReminders;
  periods: number;
  /** Reports companies have started or sent for it. */
  reports: number;
}
export interface ProgramReportsView {
  programId: string;
  programTitle: string;
  editable: boolean;
  version: string;
  activities: ReportActivityView[];
  /** Published «گزارش شرکت» forms to choose from. */
  forms: StageFormChoice[];
}

// ─── Company: fill and send ──────────────────────────────────────────────────

const answerValue = z.union([z.string().max(10_000), z.number().finite(), z.boolean(), z.array(z.string().max(40)).max(30), z.null()]);
export const reportAnswersSchema = z.record(z.string().regex(/^[a-z0-9]{4,24}$/), answerValue).refine((a) => Object.keys(a).length <= 800, 'پاسخ‌ها بیش از اندازه است.');
export const reportSaveSchema = z.object({
  answers: reportAnswersSchema,
  /** The report's updatedAt the draft was based on; null for the first save. */
  version: z.string().max(40).nullable(),
});
export const reportSubmitSchema = reportSaveSchema;
export type ReportSaveInput = z.input<typeof reportSaveSchema>;

// ─── Coach: review ───────────────────────────────────────────────────────────

export const reportReviewSchema = z
  .object({
    submissionId: z.uuid(),
    verdict: z.enum(REPORT_VERDICTS),
    feedback: z.string().trim().max(3000, 'بازخورد حداکثر ۳۰۰۰ نویسه است.').optional().default(''),
  })
  .refine((v) => v.verdict !== 'revision' || v.feedback.length >= 10, { message: 'بنویسید شرکت چه چیزی را اصلاح کند (دست‌کم ۱۰ نویسه).', path: ['feedback'] });
export type ReportReviewInput = z.input<typeof reportReviewSchema>;

// ─── Views ───────────────────────────────────────────────────────────────────

/** One period of one reporting activity for one company. */
export interface ReportRow {
  activityId: string;
  activityTitle: string;
  /** The period's due day; with activityId it names the report. */
  dueOn: string;
  /** 1-based period number and how many periods the activity has. */
  period: number;
  periods: number;
  reportId: string | null;
  status: ReportStatus;
  /** Past its due day (Tehran) and not sent. */
  overdue: boolean;
  submissions: number;
  lastSubmittedAt: string | null;
}

export interface ReportCounts {
  due: number;
  draft: number;
  submitted: number;
  revision: number;
  accepted: number;
  overdue: number;
}

export interface ReportSubmissionView {
  id: string;
  number: number;
  answers: Answers;
  submittedBy: PersonRef | null;
  submittedAt: string;
  review: { verdict: ReportVerdict; feedback: string; by: PersonRef | null; at: string } | null;
}

export interface ReportView extends ReportRow {
  description: string;
  submitter: ReportSubmitter;
  /** The form version this report is filled in (fixed when the report is started). Score criteria are left out. */
  form: { name: string; number: number; definition: FormDefinition } | null;
  /** The answers being edited: the draft, or the newest submission. */
  answers: Answers;
  files: Record<string, FileMeta>;
  submissionsList: ReportSubmissionView[];
  /** The report's version for saves; null before the first save. */
  version: string | null;
}

export interface UpcomingReport {
  activityId: string;
  activityTitle: string;
  dueOn: string;
}

/** Company › «وظایف و گزارش‌دهی» › reports. */
export interface CompanyReportsView {
  state: 'active' | 'archived';
  programTitle: string | null;
  reports: ReportRow[];
  counts: ReportCounts;
  /** The next period of each activity that is not open yet. */
  upcoming: UpcomingReport[];
}

export interface CompanyReportDetail extends ReportView {
  /** The signed-in member may edit and send now. */
  canEdit: boolean;
  /** Why not, when it is still the company's turn (e.g. only the owner submits). */
  lockedReason: string | null;
  programTitle: string;
}

/** Coach › one company › reports. */
export interface StaffReportsView {
  companyId: string;
  companyName: string;
  programTitle: string;
  graduated: boolean;
  reports: ReportRow[];
  counts: ReportCounts;
  upcoming: UpcomingReport[];
  /** The program has reporting activities at all. */
  configured: boolean;
}

export interface StaffReportDetail extends ReportView {
  companyId: string;
  companyName: string;
  programTitle: string;
  editable: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export function emptyReportCounts(): ReportCounts {
  return { due: 0, draft: 0, submitted: 0, revision: 0, accepted: 0, overdue: 0 };
}

export function countReports(rows: Pick<ReportRow, 'status' | 'overdue'>[]): ReportCounts {
  const c = emptyReportCounts();
  for (const r of rows) {
    if (r.status === 'not_started') c.due += 1;
    else c[r.status] += 1;
    if (r.overdue) c.overdue += 1;
  }
  return c;
}

/** The company still owes the report: nothing sent, or a revision was asked for. */
export const reportOwed = (s: ReportStatus) => s === 'not_started' || s === 'draft' || s === 'revision';

export function reportOverdue(status: ReportStatus, dueOn: string, today: string): boolean {
  return dueOn < today && reportOwed(status);
}

/** What the company owes first (revision, overdue, nearest due), then waiting, then accepted. */
export function sortReports<T extends Pick<ReportRow, 'status' | 'dueOn' | 'overdue'>>(rows: T[]): T[] {
  const rank: Record<ReportStatus, number> = { revision: 0, draft: 1, not_started: 1, submitted: 2, accepted: 3 };
  return [...rows].sort((a, b) => rank[a.status] - rank[b.status] || Number(b.overdue) - Number(a.overdue) || (rank[a.status] < 2 ? a.dueOn.localeCompare(b.dueOn) : b.dueOn.localeCompare(a.dueOn)));
}

/** Route segment of a report: activity and due day. */
export const reportKey = (activityId: string, dueOn: string) => `${activityId}~${dueOn}`;
export function parseReportKey(key: string): { activityId: string; dueOn: string } | null {
  const [activityId, dueOn] = key.split('~');
  return activityId && dueOn && /^[0-9a-f-]{36}$/i.test(activityId) && YMD.test(dueOn) ? { activityId, dueOn } : null;
}
