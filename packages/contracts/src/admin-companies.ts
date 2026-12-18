import { z } from 'zod';
import type { LifecycleLevel, LifecycleSubStatus } from './access.js';
import type { PersonRef } from './admin-programs.js';

/**
 * Admin › Companies (Admin spec §6): companies, their team, their enrollments in programs and the coaches
 * tagged to each enrollment (D-05: admin tags coaches to teams; non-exclusive, changeable, history kept).
 * The internal CRM of the same section comes in 7.4.
 */
export const ADMIN_COMPANIES_PAGE_SIZE = 20;

/** Short label of an enrollment state, for badges. */
export function enrollmentStateLabel(level: LifecycleLevel, sub: LifecycleSubStatus): string {
  if (sub === 'rejected') return 'رد شده';
  if (sub === 'withdrawn') return 'انصراف';
  if (sub === 'graduated') return 'فارغ‌التحصیل';
  return level === 'registered' ? 'ثبت‌نام‌شده' : level === 'applicant' ? 'متقاضی' : 'شرکت‌کننده';
}

/** Coaches can be tagged only while the company is applying or taking part. */
export const canTagCoaches = (level: LifecycleLevel, sub: LifecycleSubStatus) => level !== 'registered' && sub === 'active';

export const companyQuerySchema = z.object({
  q: z.string().trim().max(80).optional().default(''),
  program: z.union([z.uuid(), z.literal('all'), z.literal('none')]).optional().default('all'),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
});
export type CompanyQuery = z.output<typeof companyQuerySchema>;

export const coachTagsSchema = z.object({
  coachIds: z.array(z.uuid()).max(10, 'حداکثر ۱۰ کوچ.'),
  expectedUpdatedAt: z.iso.datetime({ offset: true }),
});

export interface EnrollmentSummary {
  id: string;
  programId: string;
  programTitle: string;
  level: LifecycleLevel;
  subStatus: LifecycleSubStatus;
  coaches: PersonRef[];
  updatedAt: string;
}

export interface AdminCompanyRow {
  id: string;
  name: string;
  sector: string | null;
  owner: PersonRef | null;
  memberCount: number;
  enrollments: EnrollmentSummary[];
  createdAt: string;
}

export interface AdminCompanyPage {
  items: AdminCompanyRow[];
  total: number;
  page: number;
  pageSize: number;
  programs: { id: string; title: string }[];
}

export interface CoachTagHistory {
  coach: PersonRef;
  from: string;
  until: string | null;
  by: PersonRef | null;
}

export interface AdminEnrollmentDetail extends EnrollmentSummary {
  /** Coaches on the program's staff who can be tagged. */
  coachCandidates: PersonRef[];
  history: { toState: string; label: string; at: string; reason: string | null }[];
  coachHistory: CoachTagHistory[];
  /** Graduation record (6.5a, P-53), with the internal note; null until graduated. */
  graduation: import('./performance.js').GraduationView | null;
  /** An accepted, active participant can be graduated by companies.manage. */
  canGraduate: boolean;
}

export interface AdminCompanyDetail extends Omit<AdminCompanyRow, 'enrollments'> {
  members: (PersonRef & { memberRole: 'owner' | 'member'; mobile: string })[];
  enrollments: AdminEnrollmentDetail[];
}
