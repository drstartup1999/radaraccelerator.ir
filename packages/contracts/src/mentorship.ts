import { z } from 'zod';
import { DEFAULT_TIMEZONE, TIMEZONES, type CalendarEventItem } from './calendar.js';

/**
 * Mentorship (6.4a, P-49): mentor profiles and directory, mentorship requests with exactly three statuses
 * (Mentor §3.3), active mentorships, sessions planned in the unified calendar and mentorship session reports
 * (kept apart from admission evaluations). Company §13.5 C, D, E, F; Coach §3.5 B; Mentor §3.2–3.4.
 */

export const MENTORSHIP_LIMITS = {
  headlineMax: 160,
  textMax: 2000,
  expertiseMax: 12,
  expertiseItemMax: 60,
  languagesMax: 8,
  topicMax: 160,
  needMin: 10,
  reasonMax: 500,
  reportMax: 3000,
} as const;

const text = (label: string, min: number, max: number) =>
  z.string().trim().min(min, `${label} دست‌کم ${min.toLocaleString('fa-IR')} نویسه است.`).max(max, `${label} حداکثر ${max.toLocaleString('fa-IR')} نویسه است.`);
const optionalText = (label: string, max: number) => z.string().trim().max(max, `${label} حداکثر ${max.toLocaleString('fa-IR')} نویسه است.`).optional().default('');
const tags = (label: string, max: number, itemMax: number) =>
  z
    .array(z.string().trim().min(2, `هر ${label} دست‌کم ۲ نویسه است.`).max(itemMax, `هر ${label} حداکثر ${itemMax} نویسه است.`))
    .max(max, `حداکثر ${max.toLocaleString('fa-IR')} ${label}.`)
    .optional()
    .default([])
    .transform((xs) => [...new Set(xs)]);
const version = z.number().int().min(1);

// ─── Mentor profile (Mentor §4) ─────────────────────────────────────────────

export const mentorProfileSchema = z.object({
  headline: text('عنوان حرفه‌ای', 3, MENTORSHIP_LIMITS.headlineMax),
  bio: optionalText('معرفی', MENTORSHIP_LIMITS.textMax),
  expertise: tags('حوزه‌ی تخصص', MENTORSHIP_LIMITS.expertiseMax, MENTORSHIP_LIMITS.expertiseItemMax).refine((xs) => xs.length > 0, 'دست‌کم یک حوزه‌ی تخصص بنویسید.'),
  background: optionalText('سابقه‌ی حرفه‌ای', MENTORSHIP_LIMITS.textMax),
  experienceYears: z.number().int().min(0, 'سال‌های تجربه منفی نیست.').max(60, 'حداکثر ۶۰ سال.').nullable().optional().default(null),
  languages: tags('زبان', MENTORSHIP_LIMITS.languagesMax, 40),
  /** Off: the mentor stays out of the directory for new requests; current mentorships continue. */
  available: z.boolean().optional().default(true),
});
export type MentorProfileInput = z.output<typeof mentorProfileSchema>;

export interface MentorProfileView {
  headline: string;
  bio: string;
  expertise: string[];
  background: string;
  experienceYears: number | null;
  languages: string[];
  available: boolean;
  updatedAt: string | null;
}

/** One mentor in a directory: profile null until the mentor fills it. */
export interface MentorCard {
  id: string;
  name: string;
  profile: MentorProfileView | null;
  /** Approved mentorships the mentor currently has in the viewer's programs. */
  active: number;
}

// ─── Requests (exactly three statuses, Mentor §3.3) ─────────────────────────

export const MENTORSHIP_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type MentorshipStatus = (typeof MENTORSHIP_STATUSES)[number];
export const MENTORSHIP_STATUS_LABELS: Record<MentorshipStatus, string> = { pending: 'در انتظار بررسی', approved: 'تأیید شد', rejected: 'رد شد' };

export const MENTORSHIP_SOURCES = ['company', 'coach'] as const;
export type MentorshipSource = (typeof MENTORSHIP_SOURCES)[number];

/** A company asks for a mentor, or (mentorId null) asks the coaches to recommend one. */
export const mentorshipRequestSchema = z.object({
  mentorId: z.union([z.uuid(), z.literal(''), z.null()]).optional().transform((v) => (v ? v : null)),
  topic: text('موضوع', 3, MENTORSHIP_LIMITS.topicMax),
  need: text('شرح نیاز', MENTORSHIP_LIMITS.needMin, MENTORSHIP_LIMITS.textMax),
});

/** A coach recommends a mentor: for a company directly, or on a request that asked for a recommendation. */
export const mentorshipRecommendSchema = z.object({
  companyId: z.uuid('شرکت را انتخاب کنید.').optional(),
  mentorId: z.uuid('منتور را انتخاب کنید.'),
  topic: text('موضوع', 3, MENTORSHIP_LIMITS.topicMax).optional(),
  need: text('شرح نیاز', MENTORSHIP_LIMITS.needMin, MENTORSHIP_LIMITS.textMax).optional(),
  note: optionalText('یادداشت پیشنهاد', MENTORSHIP_LIMITS.reasonMax),
  version: version.optional(),
});

export const mentorshipDecisionSchema = z
  .object({
    decision: z.enum(['approve', 'reject']),
    reason: optionalText('دلیل', MENTORSHIP_LIMITS.reasonMax),
    version,
  })
  .superRefine((v, ctx) => {
    if (v.decision === 'reject' && v.reason.length < 5) ctx.addIssue({ code: 'custom', path: ['reason'], message: 'دلیل رد را کوتاه بنویسید؛ شرکت آن را می‌بیند.' });
  });

// ─── Sessions (planned in the unified calendar) ─────────────────────────────

export const mentorshipSessionSchema = z
  .object({
    title: text('عنوان جلسه', 3, 160),
    startsAt: z.iso.datetime({ offset: true, message: 'زمان شروع معتبر نیست.' }),
    endsAt: z.iso.datetime({ offset: true, message: 'زمان پایان معتبر نیست.' }),
    timezone: z.enum(TIMEZONES).optional().default(DEFAULT_TIMEZONE),
    location: optionalText('مکان', 300),
    meetingUrl: z
      .union([z.url({ protocol: /^https?$/, message: 'نشانی جلسه‌ی آنلاین باید با http یا https شروع شود.' }).max(500), z.literal(''), z.null()])
      .optional()
      .transform((v) => (v ? v : null)),
    /** The program's coaches attend too (Mentor §3.3: «the Coach participates when necessary»). */
    withCoach: z.boolean().optional().default(false),
    acknowledgeConflicts: z.boolean().optional().default(false),
  })
  .superRefine((v, ctx) => {
    const s = Date.parse(v.startsAt);
    const e = Date.parse(v.endsAt);
    if (!(e > s)) ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'پایان باید بعد از شروع باشد.' });
    else if (e - s > 86_400_000) ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'یک جلسه‌ی منتورینگ حداکثر یک روز است.' });
  });

// ─── Session reports (Mentor §3.4 «Mentorship Reports», Company §13.5 F) ─────

export const MENTORSHIP_REPORT_FIELDS = [
  { key: 'issues', label: 'موضوعات اصلی بررسی‌شده', required: true },
  { key: 'recommendations', label: 'توصیه‌های تخصصی', required: true },
  { key: 'opportunities', label: 'فرصت‌ها', required: false },
  { key: 'risks', label: 'ریسک‌ها', required: false },
  { key: 'nextSteps', label: 'گام‌های بعدی توافق‌شده', required: true },
  { key: 'followUp', label: 'پیگیری‌های لازم', required: false },
] as const;
export type MentorshipReportField = (typeof MENTORSHIP_REPORT_FIELDS)[number]['key'];

export const mentorshipReportSchema = z.object({
  issues: text('موضوعات اصلی', 3, MENTORSHIP_LIMITS.reportMax),
  recommendations: text('توصیه‌ها', 3, MENTORSHIP_LIMITS.reportMax),
  opportunities: optionalText('فرصت‌ها', MENTORSHIP_LIMITS.reportMax),
  risks: optionalText('ریسک‌ها', MENTORSHIP_LIMITS.reportMax),
  nextSteps: text('گام‌های بعدی', 3, MENTORSHIP_LIMITS.reportMax),
  followUp: optionalText('پیگیری‌ها', MENTORSHIP_LIMITS.reportMax),
  followUpDone: z.boolean().optional().default(false),
  /** null for a new report. */
  version: version.nullable().optional().default(null),
});
export type MentorshipReportInput = z.output<typeof mentorshipReportSchema>;

export interface MentorshipReportView {
  id: string;
  eventId: string;
  issues: string;
  recommendations: string;
  opportunities: string;
  risks: string;
  nextSteps: string;
  followUp: string;
  followUpDone: boolean;
  author: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface MentorshipSessionView {
  event: CalendarEventItem;
  report: MentorshipReportView | null;
}

export interface MentorshipRequestRow {
  id: string;
  company: { id: string; name: string };
  program: { id: string; name: string };
  mentor: { id: string; name: string } | null;
  topic: string;
  status: MentorshipStatus;
  source: MentorshipSource;
  createdAt: string;
  decidedAt: string | null;
  sessions: number;
  nextSession: string | null;
}

export interface MentorshipRequestView extends MentorshipRequestRow {
  need: string;
  requestedBy: { id: string; name: string };
  recommendedBy: { id: string; name: string } | null;
  recommendNote: string;
  decidedBy: { id: string; name: string; role: string } | null;
  rejectReason: string | null;
  sessionsList: MentorshipSessionView[];
  version: number;
  /** What the viewer may do now. */
  canDecide: boolean;
  canRecommend: boolean;
  canSchedule: boolean;
  canReport: boolean;
  /** The mentor's profile, for the company and the coach. */
  mentorProfile: MentorProfileView | null;
}

/** Context a mentor gets for an active mentorship (Mentor §3.2): profile basics, team, coaching reports. */
export interface MentorCompanyContext {
  sector: string | null;
  city: string | null;
  products: string | null;
  exportStatus: string | null;
  team: { name: string; title: string | null }[];
  reports: { title: string; period: number; periods: number; dueOn: string; status: string }[];
}

export interface MentorCompanyView extends MentorshipRequestView {
  context: MentorCompanyContext;
}

export interface MentorshipSummary {
  pending: number;
  active: number;
  openFollowUps: number;
  unreported: number;
}

export interface CompanyMentorshipView {
  /** Participant: may request; applicant/graduate: read only. */
  canRequest: boolean;
  mentors: MentorCard[];
  requests: MentorshipRequestRow[];
}

// ─── Coach information and conversations (6.4c, P-51; Company §13.5 A–B, Coach §3.5 D) ─────────

export const CONVERSATION_LIMITS = { subjectMax: 160, bodyMax: 3000 } as const;

export const conversationStartSchema = z.object({
  /** Coaches start a conversation with one company of their programs; companies leave it out. */
  companyId: z.uuid().optional(),
  subject: text('موضوع', 3, CONVERSATION_LIMITS.subjectMax),
  body: text('پیام', 2, CONVERSATION_LIMITS.bodyMax),
});

export const conversationMessageSchema = z.object({
  body: text('پیام', 2, CONVERSATION_LIMITS.bodyMax),
});

export const conversationStatusSchema = z.object({ resolved: z.boolean() });

export const CONVERSATION_STATUSES = ['open', 'resolved'] as const;
export type ConversationStatus = (typeof CONVERSATION_STATUSES)[number];
export const CONVERSATION_STATUS_LABELS: Record<ConversationStatus, string> = { open: 'باز', resolved: 'حل شد' };

export interface ConversationRow {
  id: string;
  subject: string;
  status: ConversationStatus;
  company: { id: string; name: string };
  program: { id: string; name: string };
  startedBy: 'company' | 'coach';
  messages: number;
  lastMessageAt: string;
  /** Last word is the company's: a coach should answer. */
  awaitingCoach: boolean;
}

export interface ConversationMessage {
  id: string;
  side: 'company' | 'coach';
  author: string;
  body: string;
  at: string;
}

export interface ConversationView extends ConversationRow {
  thread: ConversationMessage[];
  canPost: boolean;
  canResolve: boolean;
}

export interface CoachCard {
  id: string;
  name: string;
  /** Tagged to this company's team by the admin (D-05); otherwise one of the program's coaches. */
  assigned: boolean;
  profile: MentorProfileView | null;
}

export interface CompanyCoachView {
  /** Participant: may start and answer conversations; applicant/graduate: history only. */
  canWrite: boolean;
  program: { id: string; name: string } | null;
  coaches: CoachCard[];
  conversations: ConversationRow[];
}
