import { z } from 'zod';
import type { LifecycleLevel, LifecycleSubStatus } from './access.js';
import type { PersonRef } from './admin-programs.js';
import type { EnrollmentSummary } from './admin-companies.js';
import type { AnswerValue, FormDefinition } from './forms.js';
import type { CompanyProfile } from './company-workspace.js';
import type { CompanyDocument } from './files.js';
import type { CoachAdmissionView } from './evaluations.js';
import type { TaskAwaitingReview } from './tasks.js';

/**
 * Coach workspace (Coach spec §3.1–3.2, P-37). Coaches work as one team: every coach sees every company
 * enrolled in a program whose staff they are on (D-06), from application onwards. Tagging stays with the
 * admin (D-05); coaches see the tags and can filter by their own.
 */

/** Coach-facing lifecycle categories (§3.2 A). */
export const COACH_COMPANY_STATUSES = ['admission', 'active', 'graduated', 'closed'] as const;
export type CoachCompanyStatus = (typeof COACH_COMPANY_STATUSES)[number];
export const COACH_COMPANY_STATUS_LABELS: Record<CoachCompanyStatus, string> = {
  admission: 'متقاضی / در ارزیابی',
  active: 'شرکت‌کننده‌ی فعال',
  graduated: 'فارغ‌التحصیل',
  closed: 'رد شده یا انصراف',
};
export function coachStatusOf(level: LifecycleLevel, sub: LifecycleSubStatus): CoachCompanyStatus | null {
  if (sub === 'rejected' || sub === 'withdrawn') return 'closed';
  if (sub === 'graduated') return 'graduated';
  if (level === 'applicant') return 'admission';
  if (level === 'accepted') return 'active';
  return null; // registered companies are not in the coaches' view yet
}

export const COACH_COMPANIES_PAGE_SIZE = 20;
export const coachCompanyQuerySchema = z.object({
  q: z.string().trim().max(80).optional().default(''),
  status: z.enum(['all', ...COACH_COMPANY_STATUSES]).optional().default('all'),
  program: z.union([z.uuid(), z.literal('all')]).optional().default('all'),
  mine: z.enum(['0', '1']).optional().default('0'),
  sort: z.enum(['recent', 'name']).optional().default('recent'),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
});
export type CoachCompanyQuery = z.output<typeof coachCompanyQuerySchema>;

export interface CoachCompanyRow {
  id: string;
  name: string;
  sector: string | null;
  city: string | null;
  memberCount: number;
  /** The enrollment shown in the list: the most recent one in the coach's programs. */
  enrollment: EnrollmentSummary & { status: CoachCompanyStatus };
  /** Tagged to the signed-in coach. */
  mine: boolean;
}

export interface CoachCompanyPage {
  items: CoachCompanyRow[];
  total: number;
  page: number;
  pageSize: number;
  programs: { id: string; title: string }[];
  counts: Record<CoachCompanyStatus, number>;
}

// ── Notes ─────────────────────────────────────────────────────────────────────
export const NOTE_MAX = 1000;
export const noteSchema = z.object({
  body: z.string().trim().min(1, 'یادداشت خالی است.').max(NOTE_MAX, `حداکثر ${NOTE_MAX.toLocaleString('fa-IR')} نویسه.`),
});

/** A coach's own quick note (§3.1 D): visible only to its author. */
export interface PersonalNote {
  id: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

/** Internal note on a company (§3.2 C): shared by the coaches, never shown to the company. */
export interface CompanyNote {
  id: string;
  body: string;
  author: PersonRef | null;
  createdAt: string;
  updatedAt: string;
  mine: boolean;
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
export interface CoachDashboard {
  you: { fullName: string };
  stats: { total: number; admission: number; active: number; graduated: number };
  /** Companies tagged to this coach that are applying or taking part. */
  mine: CoachCompanyRow[];
  /** Newest submitted applications in the coach's programs. */
  newApplications: { company: { id: string; name: string }; programTitle: string; submittedAt: string }[];
  notes: PersonalNote[];
  programs: { id: string; title: string }[];
  /** Task submissions waiting for a coach in the coach's programs (6.1b, Coach spec §3.1 B). */
  awaitingReview: TaskAwaitingReview[];
  reviewCount: number;
}

// ── Company overview ─────────────────────────────────────────────────────────
export interface CoachCompanyDetail {
  id: string;
  name: string;
  profile: CompanyProfile;
  members: (PersonRef & { title: string | null; memberRole: 'owner' | 'member'; mobile: string })[];
  enrollments: (EnrollmentSummary & {
    status: CoachCompanyStatus;
    history: { label: string; at: string; reason: string | null }[];
  })[];
  /** The submitted application (if any) in a program of this coach, as the company answered it. */
  application: {
    programTitle: string;
    submittedAt: string | null;
    submittedBy: string | null;
    form: { name: string; version: number; definition: FormDefinition } | null;
    answers: Record<string, AnswerValue>;
  } | null;
  documents: CompanyDocument[];
  /** Admission stages, internal results and follow-up requests of the latest submitted application (5.2). */
  admission: CoachAdmissionView | null;
  notes: CompanyNote[];
  activity: { at: string; label: string; by: string | null }[];
}
