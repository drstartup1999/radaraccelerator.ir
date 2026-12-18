import { z } from 'zod';
import type { StageFormChoice, StageFormRef } from './admission.js';
import type { PersonRef } from './admin-programs.js';
import { answersSchema } from './applications.js';
import type { CouncilMemberProgress, CouncilMemberState } from './council.js';
import type { Answers, FormDefinition } from './forms.js';
import type { RoadmapPhaseState } from './roadmap.js';

/**
 * Project and performance evaluation by the Strategic Council (6.5b, P-54; Council spec §3.3).
 * A coach of the program asks for an evaluation once a milestone or a project is complete (no automatic cycles).
 * Every council member of the program evaluates on their own with the program's project evaluation form;
 * once all have submitted (or the admin closes it), per-criterion averages and the weighted overall score are
 * computed and kept. Scores and comments are internal: the company never sees them.
 */

export const PROJECT_EVALUATION_LIMITS = { titleMin: 3, titleMax: 200, summaryMin: 20, summaryMax: 4000, noteMax: 2000, commentMin: 10, commentMax: 4000, reasonMin: 5, reasonMax: 1000 } as const;
const fa = (n: number) => n.toLocaleString('fa-IR');
const L = PROJECT_EVALUATION_LIMITS;
const stamp = z.iso.datetime({ offset: true });

export const PROJECT_EVALUATION_STATUSES = ['open', 'completed', 'cancelled'] as const;
export type ProjectEvaluationStatus = (typeof PROJECT_EVALUATION_STATUSES)[number];
export const PROJECT_EVALUATION_STATUS_LABELS: Record<ProjectEvaluationStatus, string> = {
  open: 'در انتظار ارزیابی شورا',
  completed: 'نتیجه حساب شد',
  cancelled: 'لغو شد',
};

/** Admin › program: which published form (purpose project_evaluation) new requests use. */
export const projectEvaluationFormSchema = z.object({ formVersionId: z.uuid().nullable() });

/** Coach: ask the council to evaluate a completed milestone, or a project described in words. */
export const projectEvaluationRequestSchema = z.object({
  milestoneId: z.uuid().nullable().optional().default(null),
  title: z
    .string()
    .trim()
    .min(L.titleMin, `عنوان پروژه دست‌کم ${fa(L.titleMin)} نویسه است.`)
    .max(L.titleMax, `عنوان پروژه حداکثر ${fa(L.titleMax)} نویسه است.`),
  summary: z
    .string()
    .trim()
    .min(L.summaryMin, `شرح تکمیل دست‌کم ${fa(L.summaryMin)} نویسه است.`)
    .max(L.summaryMax, `شرح تکمیل حداکثر ${fa(L.summaryMax)} نویسه است.`),
  note: z.string().trim().max(L.noteMax, `پیام به شورا حداکثر ${fa(L.noteMax)} نویسه است.`).optional().default(''),
});
export type ProjectEvaluationRequestInput = z.input<typeof projectEvaluationRequestSchema>;

/** Cancel an open request (the coach who asked, or an admin) with a reason. */
export const projectEvaluationCancelSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(L.reasonMin, `دلیل را دست‌کم در ${fa(L.reasonMin)} نویسه بنویسید.`)
    .max(L.reasonMax, `دلیل حداکثر ${fa(L.reasonMax)} نویسه است.`),
  expectedUpdatedAt: stamp,
});
/** Admin closes the evaluation with the reviews submitted so far (a member cannot take part). */
export const projectEvaluationCloseSchema = projectEvaluationCancelSchema;

export const projectReviewSaveSchema = z.object({ answers: answersSchema, comment: z.string().max(L.commentMax), expectedUpdatedAt: stamp });
export const projectReviewSubmitSchema = z.object({ expectedUpdatedAt: stamp });

export const PROJECT_REVIEW_COMMENT = { label: 'جمع‌بندی ارزیابی', hint: 'نقاط قوت، کاستی‌ها و پیشنهاد شما برای ادامه‌ی کار. فقط شورا، کوچ و مدیر می‌بینند.' } as const;

export const PROJECT_EVALUATION_FILTERS = ['todo', 'waiting', 'done'] as const;
export type ProjectEvaluationFilter = (typeof PROJECT_EVALUATION_FILTERS)[number];
export const PROJECT_EVALUATION_FILTER_LABELS: Record<ProjectEvaluationFilter, string> = { todo: 'منتظر ارزیابی من', waiting: 'منتظر اعضای دیگر', done: 'نتیجه‌دار و بسته' };
export const projectEvaluationQuerySchema = z.object({
  filter: z.enum(PROJECT_EVALUATION_FILTERS).optional().default('todo'),
  program: z.string().max(40).optional().default(''),
  q: z.string().trim().max(100).optional().default(''),
});

// ─── views ───────────────────────────────────────────────────────────────────

export interface ProjectEvaluationResultView {
  score: number;
  scale: { min: number; max: number } | null;
  memberCount: number;
  computedAt: string;
  /** Closed by the admin before every member submitted. */
  closedEarly: boolean;
  criteria: { id: string; label: string; weight: number; average: number | null }[];
}

export interface ProjectEvaluationRow {
  id: string;
  company: { id: string; name: string };
  programId: string;
  programTitle: string;
  title: string;
  milestone: { id: string; title: string; achievedAt: string | null } | null;
  requestedBy: PersonRef | null;
  requestedAt: string;
  status: ProjectEvaluationStatus;
  submitted: number;
  members: number;
  /** Council only: where the signed-in member stands. */
  you?: CouncilMemberState;
  score: number | null;
  scale: { min: number; max: number } | null;
  updatedAt: string;
}

export interface ProjectEvaluationsPage {
  rows: ProjectEvaluationRow[];
  programs: { id: string; title: string }[];
  counts: Record<ProjectEvaluationFilter, number>;
}

export interface ProjectReviewIndividual {
  member: PersonRef;
  score: number | null;
  comment: string;
  submittedAt: string | null;
}

/** One evaluation file (Council §3.3 details). Individual reviews appear only once the result exists. */
export interface ProjectEvaluationDetail extends ProjectEvaluationRow {
  summary: string;
  note: string;
  cancelReason: string | null;
  company: { id: string; name: string; sector: string | null; description: string | null };
  form: { name: string; version: number; definition: FormDefinition } | null;
  roadmap: { title: string; state: RoadmapPhaseState; deliverables: string[]; milestones: { id: string; title: string; dueOn: string | null; achievedAt: string | null }[] }[];
  /** Coach reports of the company in the program: reviewed periodic reports (title and period). */
  reports: { title: string; period: string; status: string; submittedAt: string | null }[];
  memberProgress: CouncilMemberProgress[];
  myReview: { id: string; state: CouncilMemberState } | null;
  canReview: boolean;
  result: ProjectEvaluationResultView | null;
  individual: ProjectReviewIndividual[];
  /** Earlier evaluations of the same company in the program, for comparison. */
  history: ProjectEvaluationRow[];
  canCancel: boolean;
  canClose: boolean;
}

export interface ProjectReviewView {
  id: string;
  evaluationId: string;
  title: string;
  company: { id: string; name: string };
  programTitle: string;
  status: 'draft' | 'submitted';
  answers: Answers;
  comment: string;
  score: number | null;
  updatedAt: string;
  submittedAt: string | null;
  form: { name: string; version: number; definition: FormDefinition };
  editable: boolean;
}

/** Coach › one company › project evaluations. */
export interface CoachProjectEvaluationsView {
  companyId: string;
  companyName: string;
  programId: string;
  programTitle: string;
  graduated: boolean;
  /** The admin picked a project evaluation form for the program. */
  formReady: boolean;
  /** The program has council members to evaluate. */
  councilReady: boolean;
  /** Achieved milestones not yet sent to the council (or whose request was cancelled). */
  milestones: { id: string; title: string; phase: string; achievedAt: string }[];
  evaluations: ProjectEvaluationRow[];
}

/** Admin › program › project evaluation form and all requests. */
export interface ProgramProjectEvaluationsView {
  programId: string;
  programTitle: string;
  editable: boolean;
  form: StageFormRef | null;
  choices: StageFormChoice[];
  councilMembers: number;
  evaluations: ProjectEvaluationRow[];
}
