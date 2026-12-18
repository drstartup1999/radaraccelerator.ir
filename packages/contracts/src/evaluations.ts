import type { DecisionView } from './decisions.js';
import { z } from 'zod';
import { ADMISSION_STAGE_LABELS, UNSCORED_STAGES, type AdmissionStageKind, type StageEvaluatorRole } from './admission.js';
import type { PersonRef } from './admin-programs.js';
import { allFields, scoreFields, validateAnswers, weightedScore, type Answers, type FormDefinition } from './forms.js';
import type { CouncilOutcome } from './council.js';
import type { FileMeta } from './files.js';

/**
 * Admission evaluations (Coach spec §3.3, Admin §4.3 B, P-38). Every middle stage of a program's admission
 * (CV review, initial interview, language, business knowledge, psychological) is performed by the staff role
 * the admin chose for it (3.4), on the stage's published form. One evaluation per application and stage:
 * the evaluator who starts it owns it until they submit or discard it. Submitting freezes the answers, the
 * weighted score and the stage's cut-off at that moment; nothing is changed afterwards.
 *
 * Scores, comments and stage results are internal. Companies only ever see which stage they are in (P-38).
 */

/** Stages evaluated one by one by staff before the Strategic Council (the council's own evaluations: council.ts). */
export const EVALUATED_STAGES = ['cv_review', 'initial_interview', 'language', 'business_knowledge', 'psychological'] as const satisfies readonly AdmissionStageKind[];
export type EvaluatedStage = (typeof EVALUATED_STAGES)[number];
export const isEvaluatedStage = (k: string): k is EvaluatedStage => (EVALUATED_STAGES as readonly string[]).includes(k);
/** Stages with an evaluation form: the staff stages and the council's independent member evaluations (5.4, P-40). */
export type ScoredStage = EvaluatedStage | 'council';

export const EVALUATION_STATUSES = ['draft', 'submitted'] as const;
export type EvaluationStatus = (typeof EVALUATION_STATUSES)[number];

/** What the evaluator writes next to the criteria, named for the stage (§3.3 B). */
export const EVALUATION_COMMENT_LABELS: Record<ScoredStage, { label: string; hint: string }> = {
  cv_review: { label: 'جمع‌بندی و نظر شما', hint: 'نقاط قوت و ضعف پرونده و دلیل امتیازها. شرکت این متن را نمی‌بیند.' },
  initial_interview: { label: 'یادداشت مصاحبه و بازخورد', hint: 'آن‌چه در مصاحبه گذشت و بازخورد شما. شرکت این متن را نمی‌بیند.' },
  language: { label: 'جمع‌بندی ارزیابی زبان', hint: 'شرکت این متن را نمی‌بیند.' },
  business_knowledge: { label: 'جمع‌بندی ارزیابی دانش کسب‌وکار', hint: 'شرکت این متن را نمی‌بیند.' },
  psychological: { label: 'یافته‌های مرتبط', hint: 'فقط برای شناخت بیشتر؛ در امتیاز پذیرش اثر ندارد. شرکت این متن را نمی‌بیند.' },
  council: { label: 'جمع‌بندی شما از پرونده و مصاحبه‌ی نهایی', hint: 'اعضای دیگر شورا تا وقتی نتیجه حساب نشده آن را نمی‌بینند. شرکت هرگز نمی‌بیند.' },
};
export const EVALUATION_COMMENT_MAX = 4000;

const comment = z
  .string()
  .transform((v) => v.trim())
  .pipe(z.string().max(EVALUATION_COMMENT_MAX, `حداکثر ${EVALUATION_COMMENT_MAX.toLocaleString('fa-IR')} نویسه.`));
const answersSchema = z.record(z.string().max(40), z.union([z.string().max(6000), z.number(), z.boolean(), z.array(z.string().max(80)).max(30), z.null()]));

export const startEvaluationSchema = z.object({ stage: z.enum(EVALUATED_STAGES) });
export const saveEvaluationSchema = z.object({ answers: answersSchema, comment, expectedUpdatedAt: z.iso.datetime({ offset: true }) });
export type SaveEvaluationInput = z.input<typeof saveEvaluationSchema>;
export const submitEvaluationSchema = z.object({ expectedUpdatedAt: z.iso.datetime({ offset: true }) });
export const discardEvaluationSchema = submitEvaluationSchema;

/**
 * What still blocks submitting an evaluation: required questions, every scoring criterion, and the comment.
 * Psychological findings carry no score (P-26), so their criteria are not required.
 */
export function evaluationProblems(stage: ScoredStage, d: FormDefinition, answers: Answers, commentText: string): { fields: Record<string, string>; comment: string | null } {
  const fields = validateAnswers(d, answers);
  if (stage !== 'psychological') {
    for (const f of scoreFields(d)) if (typeof answers[f.id] !== 'number' && !fields[f.id]) fields[f.id] = 'به این معیار امتیاز دهید.';
  }
  return { fields, comment: commentText.trim().length < 10 ? 'جمع‌بندی را دست‌کم در یک جمله بنویسید.' : null };
}

/** Score of an evaluation on its form's scale; psychological findings never have one. */
export function evaluationScore(stage: EvaluatedStage, d: FormDefinition, answers: Answers): number | null {
  if (stage === 'psychological') return null;
  return weightedScore(d, answers).score;
}

/** Only questions of the form are kept, and file answers are not used in evaluation forms. */
export function keepEvaluationAnswers(d: FormDefinition, answers: Answers): Answers {
  const out: Answers = {};
  for (const f of allFields(d)) if (f.type !== 'file' && answers[f.id] !== undefined) out[f.id] = answers[f.id]!;
  return out;
}

// ── stage progress ────────────────────────────────────────────────────────────

/**
 * - done: finished (application submitted, or the stage's evaluation submitted and not below the cut-off)
 * - current: the stage the application is in now
 * - held: evaluated below the stage's cut-off; the application waits for the admin's decision (5.5)
 * - upcoming: later stages
 */
export type StageState = 'done' | 'current' | 'held' | 'upcoming';
export const STAGE_STATE_LABELS: Record<StageState, string> = { done: 'انجام شد', current: 'مرحله‌ی فعلی', held: 'زیر حد نصاب؛ منتظر تصمیم مدیر', upcoming: 'در صف' };

export interface StageResultInput {
  kind: AdmissionStageKind;
  /** Submitted evaluation of the stage, when there is one. */
  submitted: { passed: boolean | null } | null;
}

/** Walks the program's stages in order and says where the application stands (P-38). */
export function stageStates(stages: StageResultInput[], applicationSubmitted: boolean): StageState[] {
  const out: StageState[] = [];
  let open = true; // no earlier stage is current or held
  for (const s of stages) {
    if (!open) {
      out.push('upcoming');
      continue;
    }
    if (s.kind === 'application') {
      out.push(applicationSubmitted ? 'done' : 'current');
      open = applicationSubmitted;
      continue;
    }
    if (s.submitted && (isEvaluatedStage(s.kind) || s.kind === 'council')) {
      if (s.submitted.passed === false) {
        out.push('held');
        open = false;
      } else out.push('done');
      continue;
    }
    out.push('current');
    open = false;
  }
  return out;
}

/** What a company sees: stage names and where it is, never a score, a cut-off or "held" (P-38). */
export function companyStageState(s: StageState): 'done' | 'current' | 'upcoming' {
  return s === 'held' ? 'current' : s;
}

// ── views ─────────────────────────────────────────────────────────────────────

export interface EvaluationSummary {
  id: string;
  stage: ScoredStage;
  status: EvaluationStatus;
  evaluator: PersonRef | null;
  /** Weighted score on the form's scale (submitted only). */
  score: number | null;
  /** The stage's cut-off when it was submitted. */
  passScore: number | null;
  passed: boolean | null;
  scale: { min: number; max: number } | null;
  submittedAt: string | null;
  updatedAt: string;
  mine: boolean;
}

/** One stage of an application as staff see it. */
export interface StageProgress {
  kind: AdmissionStageKind;
  label: string;
  state: StageState;
  evaluatorRole: StageEvaluatorRole | null;
  /** The signed-in staff member performs this stage (their role on the program matches). */
  yours: boolean;
  /** The stage has a published form to evaluate with. */
  formReady: boolean;
  passScore: number | null;
  scored: boolean;
  evaluation: EvaluationSummary | null;
  /** Council stage: members' progress and the automatic result (P-40); internal like every score. */
  council?: { submitted: number; members: number; result: { score: number; outcome: CouncilOutcome | null } | null };
}

export const stageScored = (k: AdmissionStageKind) => !UNSCORED_STAGES.includes(k);
export const stageLabel = (k: AdmissionStageKind) => ADMISSION_STAGE_LABELS[k].label;

// ── follow-up requests (§3.3 B.3) ─────────────────────────────────────────────

export const INFO_REQUEST_STATUSES = ['open', 'answered', 'closed'] as const;
export type InfoRequestStatus = (typeof INFO_REQUEST_STATUSES)[number];
export const INFO_REQUEST_STATUS_LABELS: Record<InfoRequestStatus, string> = { open: 'منتظر پاسخ شرکت', answered: 'پاسخ داده شد', closed: 'تکمیل شد' };
export const INFO_REQUEST_MAX = 1000;
const requestText = (min: number, msg: string) =>
  z
    .string()
    .trim()
    .min(min, msg)
    .max(INFO_REQUEST_MAX, `حداکثر ${INFO_REQUEST_MAX.toLocaleString('fa-IR')} نویسه.`);
export const createInfoRequestSchema = z.object({ body: requestText(10, 'بنویسید چه مدرک یا اطلاعاتی لازم است.') });
export const replyInfoRequestSchema = z.object({ body: requestText(2, 'پاسخ را بنویسید.') });

/** A request for missing documents or information, sent by staff to the applicant. Its text is meant for the company. */
export interface InfoRequest {
  id: string;
  programTitle: string;
  body: string;
  status: InfoRequestStatus;
  requestedBy: PersonRef | null;
  createdAt: string;
  reply: { body: string; by: PersonRef | null; at: string } | null;
  closedAt: string | null;
}

/** The coach's admission view of one application (§3.3 A–C). */
export interface CoachAdmissionView {
  applicationId: string;
  programId: string;
  programTitle: string;
  submittedAt: string | null;
  /** Lifecycle of the enrollment; evaluation only happens while it is an active applicant. */
  active: boolean;
  stages: StageProgress[];
  requests: InfoRequest[];
  /** Staff may send follow-up requests now (active applicant in the coach's program). */
  canRequest: boolean;
  /** The announced admission decision; a coach verifies the conditions of a conditional admission (P-41). */
  decision: DecisionView | null;
}

/** One evaluation opened in the evaluator's editor. */
export interface EvaluationDetail extends EvaluationSummary {
  applicationId: string;
  company: { id: string; name: string };
  programTitle: string;
  stageLabel: string;
  form: { name: string; version: number; definition: FormDefinition };
  answers: Answers;
  comment: string;
  commentLabel: { label: string; hint: string };
  /** The signed-in user owns this draft and may change it. */
  editable: boolean;
  /** Read-only context: the application as submitted and its files. */
  application: { form: { name: string; version: number; definition: FormDefinition } | null; answers: Answers; files: Record<string, FileMeta> };
  /** Earlier submitted stages of the same application, for context (internal). */
  earlier: EvaluationSummary[];
  /** Council stage only: the program's thresholds (accept, conditional) the averaged score is judged by. */
  thresholds?: { accept: number | null; conditional: number | null };
}

/** Row of the coach's admission overview (§3.3 A). */
export interface CoachAdmissionRow {
  applicationId: string;
  company: { id: string; name: string };
  programTitle: string;
  submittedAt: string | null;
  current: { kind: AdmissionStageKind; label: string; state: StageState } | null;
  doneCount: number;
  stageCount: number;
  /** The current stage is the coach role's and can be evaluated now. */
  actionable: boolean;
  /** A colleague's draft evaluation is open on the current stage. */
  inProgressBy: PersonRef | null;
  /** The signed-in coach's own draft is open on the current stage. */
  continuing: boolean;
  mine: boolean;
  openRequests: number;
  /** The current stage is the coaches' but the admin has not picked a form for it. */
  formMissing: boolean;
}

export const COACH_ADMISSION_FILTERS = ['todo', 'all', 'others', 'held'] as const;
export type CoachAdmissionFilter = (typeof COACH_ADMISSION_FILTERS)[number];
export const COACH_ADMISSION_FILTER_LABELS: Record<CoachAdmissionFilter, string> = { todo: 'کار کوچ‌ها', all: 'همه‌ی متقاضیان', others: 'نزد نقش‌های دیگر', held: 'زیر حد نصاب' };
export const coachAdmissionQuerySchema = z.object({
  filter: z.enum(COACH_ADMISSION_FILTERS).optional().default('todo'),
  mine: z.enum(['0', '1']).optional().default('0'),
  program: z.union([z.uuid(), z.literal('all')]).optional().default('all'),
  q: z.string().trim().max(80).optional().default(''),
});
export type CoachAdmissionQuery = z.output<typeof coachAdmissionQuerySchema>;

export interface CoachAdmissionPage {
  rows: CoachAdmissionRow[];
  counts: Record<CoachAdmissionFilter, number> & { drafts: number; openRequests: number };
  programs: { id: string; title: string }[];
  /** The coach's own unsubmitted evaluations. */
  myDrafts: { id: string; applicationId: string; company: { id: string; name: string }; stageLabel: string; updatedAt: string }[];
}

// ── Mentor & evaluator workspace (Mentor spec §3.4, P-39) ────────────────────

/** Staff roles that open the mentor-and-evaluator workspace (P-06). */
export const MENTOR_WORKSPACE_ROLES = ['mentor', 'evaluator'] as const satisfies readonly StageEvaluatorRole[];
export type MentorWorkspaceRole = (typeof MENTOR_WORKSPACE_ROLES)[number];
export const MENTOR_ROLE_LABELS: Record<MentorWorkspaceRole, string> = { mentor: 'منتور', evaluator: 'ارزیاب' };

/**
 * Where one of the user's evaluation assignments stands:
 * new = the stage is theirs and waiting; draft = their own unsubmitted evaluation; taken = a colleague started it;
 * submitted = they submitted it (kept read-only).
 */
export const MENTOR_ASSIGNMENT_STATUSES = ['new', 'draft', 'taken', 'submitted'] as const;
export type MentorAssignmentStatus = (typeof MENTOR_ASSIGNMENT_STATUSES)[number];

export interface MentorAssignment {
  applicationId: string;
  company: { id: string; name: string };
  programTitle: string;
  role: MentorWorkspaceRole;
  stage: { kind: EvaluatedStage; label: string };
  status: MentorAssignmentStatus;
  evaluationId: string | null;
  takenBy: PersonRef | null;
  /** The admin has not chosen a form for the stage yet, so it cannot be started. */
  formMissing: boolean;
  /** When the application reached the user (application submitted) or, for their own evaluation, when it last changed. */
  at: string | null;
  /** The user's own submitted result. */
  score: number | null;
  scale: { min: number; max: number } | null;
  passed: boolean | null;
}

export const MENTOR_EVALUATION_FILTERS = ['todo', 'done'] as const;
export type MentorEvaluationFilter = (typeof MENTOR_EVALUATION_FILTERS)[number];
export const MENTOR_EVALUATION_FILTER_LABELS: Record<MentorEvaluationFilter, string> = { todo: 'در انتظار ارزیابی', done: 'ثبت‌شده‌های من' };
export const mentorEvaluationQuerySchema = z.object({
  filter: z.enum(MENTOR_EVALUATION_FILTERS).optional().default('todo'),
  program: z.union([z.uuid(), z.literal('all')]).optional().default('all'),
  q: z.string().trim().max(80).optional().default(''),
});
export type MentorEvaluationQuery = z.output<typeof mentorEvaluationQuerySchema>;

export interface MentorProgramRef {
  id: string;
  title: string;
  roles: MentorWorkspaceRole[];
}

export interface MentorEvaluationsPage {
  rows: MentorAssignment[];
  counts: { todo: number; done: number; drafts: number };
  programs: MentorProgramRef[];
}

/** Mentor & evaluator dashboard (Mentor spec §3.1): pending evaluations first. Sessions and requests come with phase 6. */
export interface MentorDashboard {
  you: { fullName: string | null };
  programs: MentorProgramRef[];
  counts: { todo: number; done: number; drafts: number };
  pending: MentorAssignment[];
  recent: MentorAssignment[];
}
