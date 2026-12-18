import { z } from 'zod';
import type { AdmissionStageKind } from './admission.js';
import type { PersonRef } from './admin-programs.js';
import type { Answers, FormDefinition } from './forms.js';
import type { FileMeta } from './files.js';
import type { CompanyProfile, MemberRole } from './company-workspace.js';
import type { CouncilMemberProgress, CouncilOutcome, CouncilResultView } from './council.js';
import type { StageProgress } from './evaluations.js';

/**
 * Admission decisions and their announcement (Admin spec §4.3 B, Council spec §3.2, Company spec §16, P-41).
 * The council result decides; the admin only acts where the process needs a person: an application held
 * below a stage's cut-off, a council that cannot finish because a member is absent, and announcing the
 * outcome to the company (with the conditions of a conditional admission).
 */

// ── where an applicant stands, for the admin ─────────────────────────────────

export const APPLICANT_STANDINGS = ['in_progress', 'held', 'council', 'ready', 'announced'] as const;
export type ApplicantStanding = (typeof APPLICANT_STANDINGS)[number];
export const APPLICANT_STANDING_LABELS: Record<ApplicantStanding, string> = {
  in_progress: 'در حال ارزیابی',
  held: 'زیر حد نصاب، منتظر تصمیم',
  council: 'در شورای راهبردی',
  ready: 'آماده‌ی اعلام نتیجه',
  announced: 'نتیجه اعلام شد',
};

export const APPLICANT_FILTERS = ['action', 'in_progress', 'announced', 'all'] as const;
export type ApplicantFilter = (typeof APPLICANT_FILTERS)[number];
export const APPLICANT_FILTER_LABELS: Record<ApplicantFilter, string> = {
  action: 'نیاز به اقدام شما',
  in_progress: 'در جریان ارزیابی',
  announced: 'اعلام‌شده',
  all: 'همه',
};
/** Standings each filter shows. "Action" = the admin is the next step. */
export const APPLICANT_FILTER_STANDINGS: Record<ApplicantFilter, readonly ApplicantStanding[]> = {
  action: ['held', 'ready'],
  in_progress: ['in_progress', 'council'],
  announced: ['announced'],
  all: APPLICANT_STANDINGS,
};

export const applicantQuerySchema = z.object({
  filter: z.enum(APPLICANT_FILTERS).optional().default('action'),
  q: z.string().trim().max(80).optional().default(''),
});
export type ApplicantQuery = z.output<typeof applicantQuerySchema>;

export interface AdminApplicantRow {
  applicationId: string;
  company: { id: string; name: string };
  submittedAt: string | null;
  standing: ApplicantStanding;
  /** The stage the applicant is at (or was held at). */
  stage: { kind: AdmissionStageKind; label: string } | null;
  council: { submitted: number; members: number } | null;
  /** Council result (internal). */
  result: { score: number; outcome: CouncilOutcome | null } | null;
  decision: { outcome: CouncilOutcome; announcedAt: string; conditionsOpen: number } | null;
}

export interface AdminApplicantsPage {
  program: { id: string; title: string };
  rows: AdminApplicantRow[];
  counts: Record<ApplicantFilter, number>;
  /** Totals by outcome among announced decisions. */
  outcomes: Record<CouncilOutcome, number>;
}

// ── one applicant ────────────────────────────────────────────────────────────

export interface ConditionView {
  id: string;
  title: string;
  description: string;
  evidence: string | null;
  status: ConditionStatus;
  /** The company's latest submission. */
  response: string | null;
  files: FileMeta[];
  submittedAt: string | null;
  submittedBy: PersonRef | null;
  /** Correction request shown to the company. */
  feedback: string | null;
  reviewedAt: string | null;
}

/** A condition as staff see it: the internal review note and who reviewed it. */
export interface StaffConditionView extends ConditionView {
  reviewNote: string | null;
  reviewedBy: PersonRef | null;
}

export interface DecisionView {
  outcome: CouncilOutcome;
  basis: 'council' | 'held_stage';
  stage: { kind: AdmissionStageKind; label: string } | null;
  score: number | null;
  message: string;
  announcedAt: string;
  announcedBy: PersonRef | null;
  conditions: StaffConditionView[];
  conditionsMetAt: string | null;
}

export interface HeldDecisionView {
  stage: AdmissionStageKind;
  label: string;
  action: HeldStageAction;
  note: string;
  decidedBy: PersonRef | null;
  decidedAt: string;
}

/** What the admin can do next on this applicant. */
export type ApplicantAction = 'held' | 'close_council' | 'announce' | 'none';

export interface AdminApplicantDetail {
  applicationId: string;
  program: { id: string; title: string };
  company: { id: string; name: string };
  submittedAt: string | null;
  standing: ApplicantStanding;
  profile: CompanyProfile | null;
  team: { fullName: string; title: string | null; role: MemberRole }[];
  application: { form: { name: string; version: number; definition: FormDefinition } | null; answers: Answers; files: Record<string, FileMeta> };
  stages: StageProgress[];
  /** Submitted staff evaluations with their summaries (internal). */
  evaluations: { id: string; stage: AdmissionStageKind; label: string; evaluator: PersonRef | null; score: number | null; passScore: number | null; passed: boolean | null; scale: { min: number; max: number } | null; comment: string; submittedAt: string | null }[];
  held: { stage: AdmissionStageKind; label: string; score: number | null; passScore: number | null; scale: { min: number; max: number } | null } | null;
  heldDecisions: HeldDecisionView[];
  council: {
    open: boolean;
    members: CouncilMemberProgress[];
    submitted: number;
    thresholds: { accept: number | null; conditional: number | null };
    result: CouncilResultView | null;
    /** Comments of submitted members, once the result exists. */
    comments: { member: PersonRef; comment: string }[];
  };
  decision: DecisionView | null;
  next: ApplicantAction;
  /** The outcome the announcement will carry; null when the council had no thresholds (the admin picks, P-41). */
  pendingOutcome: CouncilOutcome | null;
  canManage: boolean;
}

// ── actions ──────────────────────────────────────────────────────────────────

export const HELD_STAGE_ACTIONS = ['advance', 'reject'] as const;
export type HeldStageAction = (typeof HELD_STAGE_ACTIONS)[number];
export const HELD_STAGE_ACTION_LABELS: Record<HeldStageAction, string> = { advance: 'ادامه به مرحله‌ی بعد', reject: 'رد درخواست' };

const message = z.string().trim().min(20, 'پیام به شرکت دست‌کم ۲۰ نویسه باشد.').max(3000, 'پیام حداکثر ۳۰۰۰ نویسه است.');
const note = z.string().trim().min(5, 'دلیل تصمیم را بنویسید (دست‌کم ۵ نویسه).').max(2000, 'یادداشت حداکثر ۲۰۰۰ نویسه است.');

export const heldDecisionSchema = z
  .object({ action: z.enum(HELD_STAGE_ACTIONS), note, message: message.optional() })
  .refine((v) => v.action !== 'reject' || !!v.message, { message: 'برای رد درخواست، پیام به شرکت لازم است.', path: ['message'] });
export type HeldDecisionInput = z.output<typeof heldDecisionSchema>;

export const conditionInputSchema = z.object({
  title: z.string().trim().min(3, 'عنوان شرط را بنویسید.').max(120, 'عنوان حداکثر ۱۲۰ نویسه است.'),
  description: z.string().trim().min(10, 'توضیح شرط دست‌کم ۱۰ نویسه باشد.').max(1500, 'توضیح حداکثر ۱۵۰۰ نویسه است.'),
  evidence: z.string().trim().max(300, 'مدرک لازم حداکثر ۳۰۰ نویسه است.').optional().default(''),
});
export type ConditionInput = z.output<typeof conditionInputSchema>;
export const MAX_CONDITIONS = 10;

export const announceSchema = z
  .object({
    /** Only when the council had no thresholds (pendingOutcome null). */
    outcome: z.enum(['accepted', 'conditional', 'rejected']).optional(),
    message,
    conditions: z.array(conditionInputSchema).max(MAX_CONDITIONS, `حداکثر ${MAX_CONDITIONS} شرط.`).optional().default([]),
  });
export type AnnounceInput = z.output<typeof announceSchema>;

export const closeCouncilSchema = z.object({ note });

/** Starting text for the message to the company, by outcome (the admin edits it before announcing). */
export const DEFAULT_DECISION_MESSAGES: Record<CouncilOutcome, (program: string) => string> = {
  accepted: (p) => `با سپاس از شرکت شما در فرایند پذیرش «${p}»، خوشحالیم اعلام کنیم که درخواست شما پذیرفته شد. از همین حالا بخش‌های برنامه در فضای کاری شما باز است و کوچ برنامه برای قدم‌های بعدی با شما در تماس خواهد بود.`,
  conditional: (p) => `با سپاس از شرکت شما در فرایند پذیرش «${p}»، درخواست شما به‌صورت مشروط پذیرفته شد. شرط‌های زیر را در بخش «شرایط پذیرش» ببینید و مدارک هر شرط را ارسال کنید؛ پس از تأیید کوچ، ورود شما به برنامه کامل می‌شود.`,
  rejected: (p) => `با سپاس از وقت و دقتی که برای درخواست «${p}» گذاشتید، این بار امکان پذیرش شما در این دوره فراهم نشد. می‌توانید پروفایل خود را کامل‌تر کنید و در دوره‌های بعدی دوباره درخواست دهید.`,
};

// ── the company's view ───────────────────────────────────────────────────────

export const CONDITION_STATUSES = ['pending', 'submitted', 'needs_changes', 'met'] as const;
export type ConditionStatus = (typeof CONDITION_STATUSES)[number];
export const CONDITION_STATUS_LABELS: Record<ConditionStatus, string> = { pending: 'منتظر ارسال شما', submitted: 'در حال بررسی', needs_changes: 'نیاز به اصلاح', met: 'تأیید شد' };

export const COMPANY_OUTCOME_TITLES: Record<CouncilOutcome, string> = {
  accepted: 'درخواست شما پذیرفته شد',
  conditional: 'درخواست شما به‌صورت مشروط پذیرفته شد',
  rejected: 'این بار پذیرفته نشدید',
};

/** The announced decision as the company reads it: outcome, message and conditions. Never scores or notes. */
export interface CompanyDecision {
  programTitle: string;
  outcome: CouncilOutcome;
  message: string;
  announcedAt: string;
  conditions: ConditionView[];
  conditionsMetAt: string | null;
}

/** Lifecycle history reasons written by the announcement (P-41), as people read them. */
export const DECISION_REASON_LABELS: Record<string, string> = {
  'admission.accepted': 'نتیجه‌ی پذیرش اعلام شد: پذیرفته شد',
  'admission.conditional': 'نتیجه‌ی پذیرش اعلام شد: پذیرش مشروط',
  'admission.rejected': 'نتیجه‌ی پذیرش اعلام شد: پذیرفته نشد',
  'admission.conditions_met': 'شرط‌های پذیرش تأیید شد',
};

// ── conditions: the company submits, a coach verifies (Company spec §13.2 D, Council spec §3.2) ─────────────

export const CONDITION_MAX_FILES = 5;
export const conditionSubmitSchema = z.object({
  response: z.string().trim().min(10, 'توضیح دهید چطور این شرط را انجام داده‌اید (دست‌کم ۱۰ نویسه).').max(3000, 'توضیح حداکثر ۳۰۰۰ نویسه است.'),
  fileIds: z.array(z.uuid()).max(CONDITION_MAX_FILES, `حداکثر ${CONDITION_MAX_FILES} فایل.`).optional().default([]),
});
export type ConditionSubmitInput = z.output<typeof conditionSubmitSchema>;

export const CONDITION_VERDICTS = ['met', 'needs_changes'] as const;
export type ConditionVerdict = (typeof CONDITION_VERDICTS)[number];
export const conditionReviewSchema = z
  .object({
    verdict: z.enum(CONDITION_VERDICTS),
    feedback: z.string().trim().max(1500, 'بازخورد حداکثر ۱۵۰۰ نویسه است.').optional().default(''),
    note: z.string().trim().max(1500, 'یادداشت حداکثر ۱۵۰۰ نویسه است.').optional().default(''),
  })
  .refine((v) => v.verdict !== 'needs_changes' || v.feedback.length >= 10, { message: 'بنویسید شرکت چه چیزی را اصلاح کند (دست‌کم ۱۰ نویسه).', path: ['feedback'] });
export type ConditionReviewInput = z.output<typeof conditionReviewSchema>;
