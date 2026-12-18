import { z } from 'zod';
import type { PersonRef } from './admin-programs.js';
import type { CompanyProfile, MemberRole } from './company-workspace.js';
import type { EvaluationSummary } from './evaluations.js';
import type { FileMeta } from './files.js';
import type { Answers, FormDefinition } from './forms.js';

/**
 * Strategic Council admission evaluation (Council spec §3.2, P-40). Every council member of the program evaluates
 * the applicant independently on the council stage's form. Once all of them have submitted, the system averages
 * each criterion, computes the weighted overall score and derives the outcome from the program's thresholds.
 * There is no vote and no discretionary decision. Members see each other's scores only after the result exists.
 */

export const COUNCIL_OUTCOMES = ['accepted', 'conditional', 'rejected'] as const;
export type CouncilOutcome = (typeof COUNCIL_OUTCOMES)[number];
export const COUNCIL_OUTCOME_LABELS: Record<CouncilOutcome, string> = { accepted: 'پذیرفته', conditional: 'پذیرش مشروط', rejected: 'پذیرفته نشد' };

/** Outcome of an averaged score: ≥ accept → accepted; ≥ conditional → conditional; else rejected. Null without an accept threshold. */
export function councilOutcome(score: number, accept: number | null, conditional: number | null): CouncilOutcome | null {
  if (accept === null) return null;
  if (score >= accept) return 'accepted';
  if (conditional !== null && score >= conditional) return 'conditional';
  return 'rejected';
}

/** Per-criterion averages of the members' answers (score criteria only). */
export function averageAnswers(criteria: string[], all: Answers[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of criteria) {
    const vals = all.map((a) => a[id]).filter((v): v is number => typeof v === 'number');
    if (vals.length) out[id] = Math.round((vals.reduce((x, y) => x + y, 0) / vals.length) * 100) / 100;
  }
  return out;
}

export type CouncilMemberState = 'not_started' | 'draft' | 'submitted';
export const COUNCIL_MEMBER_STATE_LABELS: Record<CouncilMemberState, string> = { not_started: 'شروع نکرده', draft: 'در حال ارزیابی', submitted: 'ثبت کرد' };

export interface CouncilMemberProgress {
  member: PersonRef;
  state: CouncilMemberState;
  submittedAt: string | null;
  /** The member's own score: shown only once the result exists. */
  score: number | null;
  you: boolean;
}

export interface CouncilResultView {
  score: number;
  scale: { min: number; max: number } | null;
  outcome: CouncilOutcome | null;
  acceptScore: number | null;
  conditionalScore: number | null;
  memberCount: number;
  computedAt: string;
  criteria: { id: string; label: string; weight: number; average: number | null }[];
}

export const COUNCIL_FILTERS = ['todo', 'waiting', 'decided'] as const;
export type CouncilFilter = (typeof COUNCIL_FILTERS)[number];
export const COUNCIL_FILTER_LABELS: Record<CouncilFilter, string> = { todo: 'منتظر ارزیابی شما', waiting: 'منتظر اعضای دیگر', decided: 'نتیجه حساب شد' };
export const councilQuerySchema = z.object({
  filter: z.enum(COUNCIL_FILTERS).optional().default('todo'),
  program: z.union([z.uuid(), z.literal('all')]).optional().default('all'),
  q: z.string().trim().max(80).optional().default(''),
});
export type CouncilQuery = z.output<typeof councilQuerySchema>;

export interface CouncilApplicantRow {
  applicationId: string;
  company: { id: string; name: string };
  programTitle: string;
  /** When the applicant reached the council stage (the previous stage's submission). */
  reachedAt: string | null;
  you: CouncilMemberState;
  submitted: number;
  members: number;
  formReady: boolean;
  result: { score: number; outcome: CouncilOutcome | null } | null;
}

export interface CouncilAdmissionPage {
  rows: CouncilApplicantRow[];
  counts: Record<CouncilFilter, number>;
  programs: { id: string; title: string }[];
}

export interface CouncilApplicantDetail {
  applicationId: string;
  company: { id: string; name: string };
  programTitle: string;
  submittedAt: string | null;
  /** Profile and team as the company submitted them. */
  profile: CompanyProfile | null;
  team: { fullName: string; title: string | null; role: MemberRole }[];
  application: { form: { name: string; version: number; definition: FormDefinition } | null; answers: Answers; files: Record<string, FileMeta> };
  /** Results of the earlier stages with the evaluators' summaries (§3.2: all previous evaluation results). */
  earlier: (EvaluationSummary & { label: string; comment: string })[];
  members: CouncilMemberProgress[];
  form: { name: string; version: number } | null;
  thresholds: { accept: number | null; conditional: number | null };
  /** The council stage is the applicant's current stage (all earlier stages done). */
  open: boolean;
  /** The signed-in member's own evaluation, if started. */
  myEvaluationId: string | null;
  canStart: boolean;
  result: CouncilResultView | null;
}

export interface CouncilDashboard {
  you: { fullName: string | null };
  programs: { id: string; title: string }[];
  counts: Record<CouncilFilter, number>;
  todo: CouncilApplicantRow[];
  recent: CouncilApplicantRow[];
}
