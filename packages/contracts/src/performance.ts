import { z } from 'zod';
import type { LifecyclePosition } from './access.js';
import type { CompanyDecision } from './decisions.js';
import type { LearningSummary } from './learning.js';
import type { ReportCounts } from './reports.js';
import type { RoadmapPhaseState, RoadmapProgress } from './roadmap.js';
import type { TaskCounts } from './tasks.js';

/**
 * Graduation and the company's «عملکرد و سوابق» (6.5a, P-53; Company §13.6, §16 graduation transition).
 * Graduation is confirmed by an admin with companies.manage; the final summary is shared with the company,
 * the internal note never is.
 */

export const GRADUATION_LIMITS = { summaryMin: 20, summaryMax: 4000, noteMax: 2000 } as const;
const fa = (n: number) => n.toLocaleString('fa-IR');

export const graduateSchema = z.object({
  summary: z
    .string()
    .trim()
    .min(GRADUATION_LIMITS.summaryMin, `جمع‌بندی پایانی دست‌کم ${fa(GRADUATION_LIMITS.summaryMin)} نویسه است.`)
    .max(GRADUATION_LIMITS.summaryMax, `جمع‌بندی پایانی حداکثر ${fa(GRADUATION_LIMITS.summaryMax)} نویسه است.`),
  internalNote: z.string().trim().max(GRADUATION_LIMITS.noteMax, `یادداشت داخلی حداکثر ${fa(GRADUATION_LIMITS.noteMax)} نویسه است.`).optional().default(''),
  expectedUpdatedAt: z.string().min(1),
});
export type GraduateInput = z.output<typeof graduateSchema>;

/** Lifecycle history reason written by graduation. */
export const GRADUATION_REASON = 'program.graduated';

export interface GraduationView {
  summary: string;
  at: string;
  /** Staff only. */
  internalNote?: string;
  by?: string;
}

export interface PerformancePhase {
  title: string;
  state: RoadmapPhaseState;
  startsOn: string | null;
  endsOn: string | null;
  objectives: { done: number; total: number };
  milestones: { done: number; total: number };
}

export interface CompanyPerformanceView {
  position: LifecyclePosition;
  company: { id: string; name: string };
  program: { id: string; title: string } | null;
  /** When the company joined the program as a participant. */
  since: string | null;
  graduatedAt: string | null;
  /** A. Performance overview, from the program's own data (no invented metrics). */
  roadmap: { progress: RoadmapProgress; phases: PerformancePhase[] } | null;
  tasks: TaskCounts | null;
  reports: ReportCounts | null;
  learning: LearningSummary | null;
  /** B. Results the company may see: the announced admission decision and the graduation summary. */
  decision: CompanyDecision | null;
  graduation: GraduationView | null;
  /** C. The program path as recorded (lifecycle history). */
  history: { at: string; label: string }[];
}

/** How staff read the reason recorded on a lifecycle change; unknown keys are not shown. */
export const LIFECYCLE_REASON_LABELS: Record<string, string> = {
  'application.submitted': 'درخواست پذیرش ارسال شد',
  'admission.accepted': 'نتیجه‌ی پذیرش اعلام شد: پذیرفته شد',
  'admission.conditional': 'نتیجه‌ی پذیرش اعلام شد: پذیرش مشروط',
  'admission.rejected': 'نتیجه‌ی پذیرش اعلام شد: پذیرفته نشد',
  'admission.conditions_met': 'شرط‌های پذیرش تأیید شد',
  [GRADUATION_REASON]: 'فارغ‌التحصیلی تأیید شد',
};
