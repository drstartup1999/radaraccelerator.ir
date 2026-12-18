import type { CompanyDecision } from './decisions.js';
import { z } from 'zod';
import type { LifecyclePosition } from './access.js';
import type { AdmissionStageKind } from './admission.js';
import type { InfoRequest } from './evaluations.js';
import type { CompanyProfile, MemberRole, profileCompletion } from './company-workspace.js';
import type { FileMeta } from './files.js';
import { allFields, validateAnswers, type AnswerValue, type Answers, type FormDefinition } from './forms.js';

/**
 * Company workspace › Admission application (Company spec §13.2 C, §16 Level 1 → 2; P-33).
 * The form comes from the program's application stage (3.4); applicants see every question except
 * score criteria, which belong to the evaluators who read the application later.
 */

export const APPLICATION_STATUSES = ['draft', 'submitted'] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = { draft: 'پیش‌نویس', submitted: 'ارسال‌شده' };

/** The part of a form an applicant fills in: score criteria and sections left empty without them are removed. */
export function applicantForm(d: FormDefinition): FormDefinition {
  return {
    scoring: d.scoring,
    sections: d.sections.map((s) => ({ ...s, fields: s.fields.filter((f) => f.type !== 'score') })).filter((s) => s.fields.length > 0),
  };
}

/** Only answers to questions in the form are kept; anything else (an old field, a score) is dropped. */
export function keepFormAnswers(d: FormDefinition, answers: Answers): Answers {
  const ids = new Set(allFields(d).map((f) => f.id));
  return Object.fromEntries(Object.entries(answers).filter(([k]) => ids.has(k)));
}

/** Per-section progress of the applicant form: answered required questions and errors in what is filled. */
export function applicationProgress(d: FormDefinition, answers: Answers) {
  const errors = validateAnswers(d, answers);
  const sections = d.sections.map((s) => {
    const required = s.fields.filter((f) => f.required);
    const answered = required.filter((f) => !isEmptyAnswer(answers[f.id])).length;
    const invalid = s.fields.filter((f) => errors[f.id]).length;
    return { id: s.id, title: s.title, required: required.length, answered, invalid, done: invalid === 0 && answered === required.length };
  });
  const required = sections.reduce((a, s) => a + s.required, 0);
  const answered = sections.reduce((a, s) => a + s.answered, 0);
  return { sections, errors, complete: Object.keys(errors).length === 0, percent: required ? Math.round((answered / required) * 100) : 100 };
}

/** Ids of uploaded files the answers point at. */
export function answerFileIds(d: FormDefinition, answers: Answers): string[] {
  return allFields(d)
    .filter((f) => f.type === 'file')
    .flatMap((f) => (Array.isArray(answers[f.id]) ? (answers[f.id] as string[]) : []));
}

export const isEmptyAnswer = (v: AnswerValue | undefined) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

// ── input ─────────────────────────────────────────────────────────────────────

const answerId = z.string().regex(/^[a-z0-9]{4,24}$/);
const answerValue = z.union([z.string().max(10_000), z.number().finite(), z.boolean(), z.array(z.string().max(40)).max(30), z.null()]);
export const answersSchema = z.record(answerId, answerValue).refine((a) => Object.keys(a).length <= 800, 'پاسخ‌ها بیش از اندازه است.');

export const startApplicationSchema = z.object({ programId: z.uuid() });
export const saveApplicationSchema = z.object({ answers: answersSchema, expectedUpdatedAt: z.iso.datetime({ offset: true }) });
export const submitApplicationSchema = z.object({ expectedUpdatedAt: z.iso.datetime({ offset: true }) });

// ── views ─────────────────────────────────────────────────────────────────────

export interface ApplicationProgramOption {
  id: string;
  title: string;
  slug: string;
  applyUntil: string | null;
  /** The program has published its application form. */
  formReady: boolean;
  /** This company already applied to it (submitted, or a closed earlier application). */
  applied: boolean;
}

export interface ApplicationDetail {
  id: string;
  status: ApplicationStatus;
  program: { id: string; title: string; slug: string; applyUntil: string | null; applicationOpen: boolean };
  /** The applicant part of the form version the answers belong to; null when the program has no form yet. */
  form: { name: string; version: number; definition: FormDefinition } | null;
  answers: Answers;
  /** Files referenced by file answers, by id. */
  files: Record<string, FileMeta>;
  /** Live profile for a draft, the frozen snapshot once submitted. */
  profile: CompanyProfile;
  team: { fullName: string; title: string | null; role: MemberRole }[];
  createdAt: string;
  updatedAt: string;
  updatedBy: { id: string; fullName: string } | null;
  submittedAt: string | null;
  submittedBy: { id: string; fullName: string } | null;
  /** Admission stages of the program, in order, and where the application is (names only, never scores, P-38). */
  stages: { kind: AdmissionStageKind; label: string; state: 'done' | 'current' | 'upcoming' }[];
  history: { at: string; label: string }[];
  /** Follow-up requests from the program's staff for missing documents or information. */
  requests: InfoRequest[];
  /** The announced admission decision (P-41); null until announced. */
  decision: CompanyDecision | null;
}

export interface ApplicationPage {
  position: LifecyclePosition;
  /** The signed-in member may start, edit and submit an application now. */
  canApply: boolean;
  /** The draft in progress, or the latest submitted application. */
  current: ApplicationDetail | null;
  /** Earlier applications, newest first (read-only). */
  past: { id: string; programTitle: string; status: ApplicationStatus; submittedAt: string | null }[];
  /** Programs open for applications (when the company may start one). */
  openPrograms: ApplicationProgramOption[];
  completion: ReturnType<typeof profileCompletion>;
}

/** What still blocks submission, in the order the applicant should fix it. */
export function submitBlockers(p: { completion: { percent: number }; detail: Pick<ApplicationDetail, 'form' | 'answers' | 'program'> }): string[] {
  const out: string[] = [];
  if (!p.detail.program.applicationOpen) out.push('مهلت ثبت درخواست این برنامه تمام شده است.');
  if (!p.detail.form) out.push('فرم درخواست این برنامه هنوز منتشر نشده است.');
  if (p.completion.percent < 100) out.push('پروفایل شرکت کامل نیست.');
  if (p.detail.form && !applicationProgress(p.detail.form.definition, p.detail.answers).complete) out.push('همه‌ی پرسش‌های لازم فرم پاسخ داده نشده‌اند.');
  return out;
}
