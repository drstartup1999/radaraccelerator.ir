import { z } from 'zod';
import type { FileMeta } from './files.js';
import { addDaysYmd, FINANCE_REPORT_PRESETS, type FinanceReportPreset } from './finance.js';
import { tehranDayStart, tehranYmd, YMD } from './jalali.js';

/**
 * Support & ticketing (Global Support & Ticketing spec; Admin §9.1; Company §14 C). One central ticket core:
 * companies open and follow tickets (visible to every member of the company), support staff answer and manage
 * them in the Admin workspace. 7.2a: tickets, messages with attachments, internal notes, assignment, status,
 * priority and history (P-60). Canned responses, working hours, category management and performance reports: 7.2b.
 */

export const SUPPORT_LIMITS = {
  subjectMin: 4,
  subjectMax: 120,
  bodyMin: 2,
  bodyMax: 5000,
  filesMax: 5,
  ratingCommentMax: 500,
  categoryNameMax: 60,
} as const;

/** Workspaces that can open tickets. Only the company today; the column lets coach/mentor follow without a redesign. */
export const TICKET_SOURCES = ['company'] as const;
export type TicketSource = (typeof TICKET_SOURCES)[number];

export const TICKET_PRIORITIES = ['normal', 'important', 'urgent'] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];
export const TICKET_PRIORITY_LABELS: Record<TicketPriority, string> = { normal: 'عادی', important: 'مهم', urgent: 'فوری' };

/** Spec §5 (P-07): Open, In Progress, Waiting for User, Answered, Closed. */
export const TICKET_STATUSES = ['open', 'in_progress', 'waiting_user', 'answered', 'closed'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];
/** Support staff wording. */
export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  open: 'باز',
  in_progress: 'در حال بررسی',
  waiting_user: 'منتظر پاسخ کاربر',
  answered: 'پاسخ داده شد',
  closed: 'بسته',
};
/** The same statuses as the company reads them. */
export const TICKET_STATUS_COMPANY_LABELS: Record<TicketStatus, string> = {
  open: 'در صف پشتیبانی',
  in_progress: 'در حال بررسی',
  waiting_user: 'منتظر پاسخ شما',
  answered: 'پاسخ داده شد',
  closed: 'بسته',
};
/** Statuses support may set on a reply or by hand (closing has its own action). */
export const TICKET_STAFF_STATUSES = ['open', 'in_progress', 'waiting_user', 'answered'] as const;
export type TicketStaffStatus = (typeof TICKET_STAFF_STATUSES)[number];

/** Built-in categories, created once at start-up; admins rename or add more in 7.2b. */
export const DEFAULT_TICKET_CATEGORIES = [
  { key: 'technical', name: 'مشکل فنی', description: 'خطا، کار نکردن صفحه یا دکمه، مشکل بارگذاری فایل.' },
  { key: 'finance', name: 'مالی و پرداخت', description: 'پرداخت، فاکتور، استرداد و کد تخفیف.' },
  { key: 'account', name: 'دسترسی به حساب', description: 'ورود، شماره‌ی موبایل، اعضای تیم و دسترسی‌ها.' },
  { key: 'platform', name: 'استفاده از سامانه', description: 'راهنمایی برای کار با بخش‌های رادار.' },
  { key: 'other', name: 'سایر موارد', description: 'هر موضوع دیگری که با پشتیبانی رادار است.' },
] as const;

const fa = (n: number) => n.toLocaleString('fa-IR');
const text = (label: string, min: number, max: number) =>
  z.string().trim().min(min, `${label} دست‌کم ${fa(min)} نویسه است.`).max(max, `${label} حداکثر ${fa(max)} نویسه است.`);
const fileIds = z.array(z.uuid()).max(SUPPORT_LIMITS.filesMax, `حداکثر ${fa(SUPPORT_LIMITS.filesMax)} فایل.`).optional().default([]);

export const ticketCreateSchema = z.object({
  categoryId: z.uuid('دسته را انتخاب کنید.'),
  subject: text('موضوع', SUPPORT_LIMITS.subjectMin, SUPPORT_LIMITS.subjectMax),
  body: text('شرح', 10, SUPPORT_LIMITS.bodyMax),
  fileIds,
});
export type TicketCreateInput = z.input<typeof ticketCreateSchema>;

export const ticketReplySchema = z.object({
  body: text('پیام', SUPPORT_LIMITS.bodyMin, SUPPORT_LIMITS.bodyMax),
  fileIds,
});

/** Support's reply: public (the company sees it) or an internal note; the status the ticket takes afterwards. */
export const staffReplySchema = ticketReplySchema.extend({
  internal: z.boolean().optional().default(false),
  status: z.enum(TICKET_STAFF_STATUSES).optional(),
});

/** One change of the ticket's handling fields; `version` guards against two agents changing it at once. */
export const ticketUpdateSchema = z
  .object({
    status: z.enum(TICKET_STAFF_STATUSES).optional(),
    priority: z.enum(TICKET_PRIORITIES).optional(),
    categoryId: z.uuid().optional(),
    /** A support agent's id, or null for the general queue. */
    assigneeId: z.union([z.uuid(), z.null()]).optional(),
    version: z.number().int().min(1),
  })
  .refine((v) => v.status !== undefined || v.priority !== undefined || v.categoryId !== undefined || v.assigneeId !== undefined, { message: 'چیزی برای تغییر نیست.' });

export const ticketCloseSchema = z.object({ version: z.number().int().min(1) });
export const ticketReopenSchema = z.object({ version: z.number().int().min(1) });
export const ticketRateSchema = z.object({
  rating: z.number().int().min(1, 'امتیاز را انتخاب کنید.').max(5),
  comment: z.string().trim().max(SUPPORT_LIMITS.ratingCommentMax, `حداکثر ${fa(SUPPORT_LIMITS.ratingCommentMax)} نویسه.`).optional().default(''),
});

/** «TK-000123». */
export const ticketNumber = (seq: number) => `TK-${String(seq).padStart(6, '0')}`;

export interface TicketCategoryView {
  id: string;
  name: string;
  description: string;
}

export interface TicketRow {
  id: string;
  number: string;
  subject: string;
  category: string;
  priority: TicketPriority;
  status: TicketStatus;
  companyId: string;
  companyName: string;
  createdByName: string;
  assignee: { id: string; name: string } | null;
  messages: number;
  createdAt: string;
  lastActivityAt: string;
  /** The last word is the company's and the ticket is not closed: support owes an answer. */
  awaitingSupport: boolean;
}

export interface TicketMessageView {
  id: string;
  side: 'company' | 'support';
  author: string;
  body: string;
  internal: boolean;
  files: FileMeta[];
  at: string;
}

export const TICKET_EVENT_KINDS = ['created', 'status', 'priority', 'category', 'assigned', 'closed', 'reopened', 'rated'] as const;
export type TicketEventKind = (typeof TICKET_EVENT_KINDS)[number];
export interface TicketEventView {
  id: string;
  kind: TicketEventKind;
  actor: string;
  /** Human-readable from/to (labels and names, already resolved). */
  from: string | null;
  to: string | null;
  at: string;
}

interface TicketBase {
  id: string;
  number: string;
  subject: string;
  category: { id: string; name: string };
  priority: TicketPriority;
  status: TicketStatus;
  createdByName: string;
  createdAt: string;
  lastActivityAt: string;
  firstResponseAt: string | null;
  resolvedAt: string | null;
  rating: { value: number; comment: string; at: string } | null;
  version: number;
}

/** What a company member sees: no internal notes, no internal history, only the assignee's name. */
export interface CompanyTicketView extends TicketBase {
  assigneeName: string | null;
  thread: TicketMessageView[];
  canReply: boolean;
  canClose: boolean;
  canRate: boolean;
  canReopen: boolean;
}

export interface AdminTicketView extends TicketBase {
  company: { id: string; name: string };
  assignee: { id: string; name: string } | null;
  thread: TicketMessageView[];
  history: TicketEventView[];
  canManage: boolean;
  /** Support agents a ticket can be assigned to. */
  agents: { id: string; name: string }[];
  categories: TicketCategoryView[];
  /** Active canned responses, the ticket's category first (7.2b). */
  canned: { id: string; title: string; body: string; categoryId: string | null }[];
}

export interface CompanyTicketsView {
  tickets: TicketRow[];
  categories: TicketCategoryView[];
  /** Support's working status now; null until working hours are set (7.2b). */
  availability: SupportAvailability | null;
  counts: { active: number; waitingYou: number };
}

export const ADMIN_TICKET_FILTERS = ['active', 'unassigned', 'mine', 'awaiting', 'waiting_user', 'closed', 'all'] as const;
export type AdminTicketFilter = (typeof ADMIN_TICKET_FILTERS)[number];
export const ADMIN_TICKET_FILTER_LABELS: Record<AdminTicketFilter, string> = {
  active: 'باز (همه‌ی جاری‌ها)',
  unassigned: 'بدون مسئول',
  mine: 'به من سپرده شده',
  awaiting: 'منتظر پاسخ پشتیبانی',
  waiting_user: 'منتظر پاسخ کاربر',
  closed: 'بسته',
  all: 'همه',
};
export const ADMIN_TICKET_SORTS = ['activity', 'created', 'priority'] as const;
export type AdminTicketSort = (typeof ADMIN_TICKET_SORTS)[number];
export const ADMIN_TICKET_SORT_LABELS: Record<AdminTicketSort, string> = { activity: 'آخرین فعالیت', created: 'تاریخ ایجاد', priority: 'اولویت' };

export const adminTicketQuerySchema = z.object({
  q: z.string().trim().max(80).optional().default(''),
  filter: z.enum(ADMIN_TICKET_FILTERS).optional().default('active'),
  priority: z.union([z.enum(TICKET_PRIORITIES), z.literal('')]).optional().default(''),
  category: z.union([z.uuid(), z.literal('')]).optional().default(''),
  company: z.union([z.uuid(), z.literal('')]).optional().default(''),
  assignee: z.union([z.uuid(), z.literal('')]).optional().default(''),
  sort: z.enum(ADMIN_TICKET_SORTS).optional().default('activity'),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
});
export type AdminTicketQuery = z.output<typeof adminTicketQuerySchema>;

export interface AdminTicketsPage {
  items: TicketRow[];
  total: number;
  page: number;
  pageSize: number;
  counts: { active: number; unassigned: number; urgent: number; awaiting: number; mine: number };
  company: { id: string; name: string } | null;
  categories: TicketCategoryView[];
  agents: { id: string; name: string }[];
}

// ─── 7.2b: canned responses, categories, working hours, performance report (P-61) ───────────────

export const CANNED_LIMITS = { titleMin: 3, titleMax: 80, bodyMin: 2, bodyMax: 5000, max: 200 } as const;

/** A predefined answer support inserts into a reply and edits before sending (spec §4). */
export const cannedResponseSchema = z.object({
  title: text('عنوان', CANNED_LIMITS.titleMin, CANNED_LIMITS.titleMax),
  body: text('متن', CANNED_LIMITS.bodyMin, CANNED_LIMITS.bodyMax),
  /** Suggested first for tickets of this category; empty = every ticket. */
  categoryId: z.union([z.uuid(), z.literal('')]).optional().default(''),
  active: z.boolean().optional().default(true),
  /** Null when creating; the current version when editing. */
  version: z.number().int().min(1).nullable().optional().default(null),
});
export type CannedResponseInput = z.input<typeof cannedResponseSchema>;

export interface CannedResponseView {
  id: string;
  title: string;
  body: string;
  categoryId: string | null;
  categoryName: string | null;
  active: boolean;
  updatedAt: string;
  updatedByName: string;
  version: number;
}
export interface CannedResponsesView {
  items: CannedResponseView[];
  categories: TicketCategoryView[];
  canManage: boolean;
}

export const ticketCategorySchema = z.object({
  name: text('نام دسته', 2, SUPPORT_LIMITS.categoryNameMax),
  description: z.string().trim().max(200, 'توضیح حداکثر ۲۰۰ نویسه است.').optional().default(''),
  active: z.boolean().optional().default(true),
});
export type TicketCategoryInput = z.input<typeof ticketCategorySchema>;
export const ticketCategoryMoveSchema = z.object({ direction: z.enum(['up', 'down']) });

export interface AdminTicketCategoryView extends TicketCategoryView {
  active: boolean;
  builtIn: boolean;
  /** Tickets ever filed under it (a category is retired, never deleted). */
  tickets: number;
  openTickets: number;
}
export interface TicketCategoriesView {
  items: AdminTicketCategoryView[];
  canManage: boolean;
}

/** Days of the Iranian week, Saturday first; `js` is Date#getDay(). */
export const SUPPORT_WEEKDAYS = [
  { key: 'sat', label: 'شنبه', js: 6 },
  { key: 'sun', label: 'یکشنبه', js: 0 },
  { key: 'mon', label: 'دوشنبه', js: 1 },
  { key: 'tue', label: 'سه‌شنبه', js: 2 },
  { key: 'wed', label: 'چهارشنبه', js: 3 },
  { key: 'thu', label: 'پنجشنبه', js: 4 },
  { key: 'fri', label: 'جمعه', js: 5 },
] as const;
export type SupportWeekday = (typeof SUPPORT_WEEKDAYS)[number]['key'];

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const daySchema = z
  .object({ open: z.boolean(), from: z.string().regex(HHMM, 'ساعت معتبر نیست.'), to: z.string().regex(HHMM, 'ساعت معتبر نیست.') })
  .refine((d) => !d.open || toMin(d.from) < toMin(d.to), { message: 'ساعت پایان باید بعد از شروع باشد.', path: ['to'] });

export const SUPPORT_HOLIDAYS_MAX = 60;
export const supportHoursSchema = z.object({
  days: z.object(Object.fromEntries(SUPPORT_WEEKDAYS.map((d) => [d.key, daySchema])) as Record<SupportWeekday, typeof daySchema>),
  /** Closed days (Tehran calendar days), e.g. official holidays. */
  holidays: z
    .array(z.object({ date: z.string().regex(YMD, 'تاریخ معتبر نیست.'), label: z.string().trim().max(60, 'عنوان تعطیلی حداکثر ۶۰ نویسه است.').optional().default('') }))
    .max(SUPPORT_HOLIDAYS_MAX, `حداکثر ${fa(SUPPORT_HOLIDAYS_MAX)} روز تعطیل.`)
    .optional()
    .default([]),
  /** Shown to companies under the availability status. */
  notice: z.string().trim().max(300, 'پیام حداکثر ۳۰۰ نویسه است.').optional().default(''),
  version: z.number().int().min(0),
});
export type SupportHoursInput = z.input<typeof supportHoursSchema>;
export type SupportHours = Omit<z.output<typeof supportHoursSchema>, 'version'>;

/** A starting point offered in the admin form only; nothing applies until an admin saves it. */
export const SUPPORT_HOURS_TEMPLATE: SupportHours = {
  days: {
    sat: { open: true, from: '08:00', to: '16:00' },
    sun: { open: true, from: '08:00', to: '16:00' },
    mon: { open: true, from: '08:00', to: '16:00' },
    tue: { open: true, from: '08:00', to: '16:00' },
    wed: { open: true, from: '08:00', to: '16:00' },
    thu: { open: false, from: '08:00', to: '12:00' },
    fri: { open: false, from: '08:00', to: '12:00' },
  },
  holidays: [],
  notice: '',
};

export interface SupportAvailability {
  open: boolean;
  /** When the current or next support period starts (null when open now or nothing is scheduled in two weeks). */
  nextOpenAt: string | null;
  /** When the current period ends (only while open). */
  closesAt: string | null;
  notice: string;
}

function tehranClock(at: Date): { ymd: string; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at);
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return { ymd: tehranYmd(at), minutes: h * 60 + m };
}
const weekdayOf = (ymd: string) => SUPPORT_WEEKDAYS.find((d) => d.js === new Date(`${ymd}T12:00:00Z`).getUTCDay())!.key;
const at = (ymd: string, minutes: number) => new Date(tehranDayStart(ymd).getTime() + minutes * 60_000);

/** Whether support is working at `now` (Tehran time), and when it next opens or closes (spec §7). */
export function supportAvailability(h: SupportHours, now: Date): SupportAvailability {
  const holidays = new Set(h.holidays.map((x) => x.date));
  const { ymd, minutes } = tehranClock(now);
  for (let i = 0; i < 15; i++) {
    const day = addDaysYmd(ymd, i);
    const d = h.days[weekdayOf(day)];
    if (!d.open || holidays.has(day)) continue;
    const from = toMin(d.from);
    const to = toMin(d.to);
    if (i === 0 && minutes >= to) continue;
    if (i === 0 && minutes >= from) return { open: true, nextOpenAt: null, closesAt: at(day, to).toISOString(), notice: h.notice };
    return { open: false, nextOpenAt: at(day, from).toISOString(), closesAt: null, notice: h.notice };
  }
  return { open: false, nextOpenAt: null, closesAt: null, notice: h.notice };
}

export interface SupportHoursView {
  /** Null until an admin saves working hours for the first time. */
  hours: SupportHours | null;
  version: number;
  updatedAt: string | null;
  updatedByName: string | null;
  availability: SupportAvailability | null;
  canManage: boolean;
}

// Performance report: same ranges as the finance report (presets of Tehran days, at most two years).
export const SUPPORT_REPORT_PRESETS = FINANCE_REPORT_PRESETS;
export const supportReportQuerySchema = z
  .object({
    from: z.union([z.string().regex(YMD, 'تاریخ معتبر نیست.'), z.literal('')]).optional().default(''),
    to: z.union([z.string().regex(YMD, 'تاریخ معتبر نیست.'), z.literal('')]).optional().default(''),
  })
  .refine((v) => !v.from || !v.to || (v.from <= v.to && (Date.parse(v.to) - Date.parse(v.from)) / 86_400_000 < 731), { message: 'بازه‌ی تاریخ معتبر نیست: «از» باید پیش از «تا» باشد و بازه حداکثر دو سال.', path: ['to'] });
export type SupportReportQuery = z.output<typeof supportReportQuerySchema>;

/** Durations in minutes of wall-clock time. */
export interface DurationStat {
  count: number;
  avgMinutes: number | null;
  medianMinutes: number | null;
}
export interface SupportAgentRow {
  id: string;
  name: string;
  /** Public replies sent in the range. */
  replies: number;
  notes: number;
  /** Tickets assigned to the agent that were closed in the range. */
  closed: number;
  /** Open tickets assigned to the agent now. */
  openNow: number;
  firstResponse: DurationStat;
  rating: { count: number; avg: number | null };
}
export interface SupportReport {
  range: { from: string; to: string; days: number; bucket: 'day' | 'month'; preset: FinanceReportPreset | null };
  totals: {
    created: number;
    createdOutsideHours: number;
    closed: number;
    reopened: number;
    /** Not closed now (whatever the range). */
    openNow: number;
    awaitingNow: number;
    unassignedNow: number;
  };
  /** Tickets created in the range that got a first answer. */
  firstResponse: DurationStat;
  /** Tickets closed in the range, from creation to closing. */
  resolution: DurationStat;
  rating: { count: number; avg: number | null; distribution: [number, number, number, number, number] };
  series: { key: string; label: string; created: number; closed: number }[];
  byAgent: SupportAgentRow[];
  byCategory: { id: string; name: string; created: number; closed: number; resolution: DurationStat }[];
  byPriority: Record<TicketPriority, number>;
}

/** «۳ ساعت و ۲۰ دقیقه», «۲ روز و ۴ ساعت», «۱۵ دقیقه». */
export function formatDuration(minutes: number | null): string {
  if (minutes === null) return '—';
  const m = Math.round(minutes);
  if (m < 60) return `${fa(Math.max(m, 0))} دقیقه`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${fa(h)} ساعت و ${fa(m % 60)} دقیقه` : `${fa(h)} ساعت`;
  const d = Math.floor(h / 24);
  return h % 24 ? `${fa(d)} روز و ${fa(h % 24)} ساعت` : `${fa(d)} روز`;
}
