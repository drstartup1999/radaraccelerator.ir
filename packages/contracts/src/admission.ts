import { z } from 'zod';
import type { FormPurpose } from './forms.js';

/**
 * Admission stages of a program (Admin spec §4.3 B, admission flow in the coach/mentor/council specs).
 * The order is the established admission lifecycle; a program turns stages on or off but does not
 * reorder them. Application and the Strategic Council stage are always used (P-25).
 */
export const ADMISSION_STAGE_KINDS = ['application', 'cv_review', 'initial_interview', 'language', 'business_knowledge', 'psychological', 'council'] as const;
export type AdmissionStageKind = (typeof ADMISSION_STAGE_KINDS)[number];

export const ADMISSION_STAGE_LABELS: Record<AdmissionStageKind, { label: string; hint: string }> = {
  application: { label: 'فرم درخواست', hint: 'شرکت فرم درخواست و مدارک را پر می‌کند.' },
  cv_review: { label: 'بررسی رزومه', hint: 'بررسی و امتیازدهی رزومه و پرونده‌ی متقاضی.' },
  initial_interview: { label: 'مصاحبه‌ی اولیه', hint: 'مصاحبه‌ی نخست با تیم متقاضی.' },
  language: { label: 'ارزیابی زبان', hint: 'سنجش توان زبان خارجی تیم.' },
  business_knowledge: { label: 'ارزیابی دانش کسب‌وکار', hint: 'سنجش دانش کسب‌وکار و صادرات.' },
  psychological: { label: 'ارزیابی روان‌شناختی', hint: 'فقط برای شناخت بیشتر؛ هرگز در امتیاز اثر ندارد.' },
  council: { label: 'مصاحبه‌ی شورای راهبردی', hint: 'اعضای شورا مستقل امتیاز می‌دهند؛ نتیجه با آستانه‌ها تعیین می‌شود.' },
};

/** Stages every program uses. */
export const REQUIRED_STAGES: readonly AdmissionStageKind[] = ['application', 'council'];
/** Stages whose result is never a score factor. */
export const UNSCORED_STAGES: readonly AdmissionStageKind[] = ['application', 'psychological'];

/** Who performs each stage. The company fills in the application itself. */
export const STAGE_EVALUATOR_ROLES = ['coach', 'mentor', 'evaluator', 'council'] as const;
export type StageEvaluatorRole = (typeof STAGE_EVALUATOR_ROLES)[number];
export const STAGE_EVALUATOR_LABELS: Record<StageEvaluatorRole, string> = { coach: 'کوچ‌های برنامه', mentor: 'منتورهای برنامه', evaluator: 'ارزیاب‌های برنامه', council: 'اعضای شورای راهبردی' };
export const DEFAULT_STAGE_EVALUATOR: Record<AdmissionStageKind, StageEvaluatorRole | null> = {
  application: null,
  cv_review: 'coach',
  initial_interview: 'coach',
  language: 'evaluator',
  business_knowledge: 'mentor',
  psychological: 'evaluator',
  council: 'council',
};
/** The template use suggested first when picking a form for a stage. */
export const STAGE_FORM_PURPOSE: Record<AdmissionStageKind, FormPurpose> = {
  application: 'application',
  cv_review: 'cv_review',
  initial_interview: 'interview',
  language: 'language',
  business_knowledge: 'business_knowledge',
  psychological: 'other',
  council: 'council',
};

const score = z.number().min(0, 'امتیاز منفی نیست.').max(100).nullable();

export const admissionStageInputSchema = z.object({
  kind: z.enum(ADMISSION_STAGE_KINDS),
  enabled: z.boolean(),
  formVersionId: z.uuid().nullable(),
  evaluatorRole: z.enum(STAGE_EVALUATOR_ROLES).nullable(),
  /** Scored middle stages: minimum weighted score to move on. Null = no cut-off, everyone moves on. */
  passScore: score,
  /** Council: at or above → accepted; at or above conditionalScore → conditionally accepted; below → rejected. */
  acceptScore: score,
  conditionalScore: score,
});
export type AdmissionStageInput = z.infer<typeof admissionStageInputSchema>;

export const admissionSetupSchema = z
  .object({
    stages: z.array(admissionStageInputSchema).length(ADMISSION_STAGE_KINDS.length),
    /** Version token from the last read ('' before the first save). */
    expectedVersion: z.string(),
  })
  .superRefine((v, ctx) => {
    const kinds = v.stages.map((s) => s.kind);
    if (new Set(kinds).size !== kinds.length) ctx.addIssue({ code: 'custom', path: ['stages'], message: 'هر مرحله یک بار.' });
    v.stages.forEach((s, i) => {
      const at = (k: string) => ['stages', i, k];
      if (REQUIRED_STAGES.includes(s.kind) && !s.enabled) ctx.addIssue({ code: 'custom', path: at('enabled'), message: 'این مرحله در همه‌ی برنامه‌ها لازم است.' });
      if (s.kind === 'application' && s.evaluatorRole) ctx.addIssue({ code: 'custom', path: at('evaluatorRole'), message: 'فرم درخواست را خود شرکت پر می‌کند.' });
      if (s.kind !== 'application' && s.enabled && !s.evaluatorRole) ctx.addIssue({ code: 'custom', path: at('evaluatorRole'), message: 'مشخص کنید چه کسی این مرحله را انجام می‌دهد.' });
      if (UNSCORED_STAGES.includes(s.kind) && (s.passScore !== null || s.acceptScore !== null || s.conditionalScore !== null)) {
        ctx.addIssue({ code: 'custom', path: at('passScore'), message: 'این مرحله امتیاز قبولی ندارد.' });
      }
      if (s.kind === 'council') {
        if (s.passScore !== null) ctx.addIssue({ code: 'custom', path: at('passScore'), message: 'نتیجه‌ی شورا با دو آستانه تعیین می‌شود.' });
        if (s.acceptScore !== null && s.conditionalScore !== null && s.conditionalScore > s.acceptScore) {
          ctx.addIssue({ code: 'custom', path: at('conditionalScore'), message: 'آستانه‌ی پذیرش مشروط نباید از پذیرش قطعی بیشتر باشد.' });
        }
      } else if (s.acceptScore !== null || s.conditionalScore !== null) {
        ctx.addIssue({ code: 'custom', path: at('acceptScore'), message: 'آستانه‌های پذیرش فقط برای مرحله‌ی شوراست.' });
      }
    });
  });
export type AdmissionSetupInput = z.infer<typeof admissionSetupSchema>;

export type AdmissionOutcome = 'accepted' | 'conditional' | 'rejected';
export const ADMISSION_OUTCOME_LABELS: Record<AdmissionOutcome, string> = { accepted: 'پذیرفته', conditional: 'پذیرش مشروط', rejected: 'رد' };

/** The council outcome for an overall score, from the stage's thresholds. Null while thresholds are missing. */
export function admissionOutcome(scoreValue: number, s: Pick<AdmissionStageInput, 'acceptScore' | 'conditionalScore'>): AdmissionOutcome | null {
  if (s.acceptScore === null) return null;
  if (scoreValue >= s.acceptScore) return 'accepted';
  if (s.conditionalScore !== null && scoreValue >= s.conditionalScore) return 'conditional';
  return 'rejected';
}

/** A published template version chosen for a stage, with what the thresholds need to know. */
export interface StageFormRef {
  versionId: string;
  templateId: string;
  templateName: string;
  number: number;
  /** Newest published version of the same template (to offer an update). */
  latestNumber: number;
  latestVersionId: string;
  scale: { min: number; max: number };
  criteria: number;
  questions: number;
}

export interface StageFormChoice {
  templateId: string;
  name: string;
  purpose: FormPurpose;
  latest: { versionId: string; number: number; scale: { min: number; max: number }; criteria: number; questions: number };
}

export interface AdmissionStageView extends AdmissionStageInput {
  form: StageFormRef | null;
  /** How many staff of the program hold the evaluator role. */
  staffCount: number | null;
}

export interface AdmissionSetupView {
  programId: string;
  programTitle: string;
  editable: boolean;
  version: string;
  stages: AdmissionStageView[];
  choices: StageFormChoice[];
  /** What is still missing before applications can be received. */
  missing: { kind: AdmissionStageKind; message: string }[];
}

/** Default stage set for a program that has never been configured. */
export function defaultStages(): AdmissionStageInput[] {
  return ADMISSION_STAGE_KINDS.map((kind) => ({
    kind,
    enabled: REQUIRED_STAGES.includes(kind) || kind === 'cv_review' || kind === 'initial_interview',
    formVersionId: null,
    evaluatorRole: DEFAULT_STAGE_EVALUATOR[kind],
    passScore: null,
    acceptScore: null,
    conditionalScore: null,
  }));
}

/** Completeness of a configuration, given the chosen forms' scales. */
export function admissionMissing(stages: AdmissionStageInput[], forms: Map<string, Pick<StageFormRef, 'scale' | 'criteria'>>): { kind: AdmissionStageKind; message: string }[] {
  const out: { kind: AdmissionStageKind; message: string }[] = [];
  for (const s of stages) {
    if (!s.enabled) continue;
    const label = ADMISSION_STAGE_LABELS[s.kind].label;
    if (!s.formVersionId) {
      out.push({ kind: s.kind, message: `برای «${label}» فرم انتخاب نشده است.` });
      continue;
    }
    const f = forms.get(s.formVersionId);
    if (!UNSCORED_STAGES.includes(s.kind) && f && f.criteria === 0) out.push({ kind: s.kind, message: `فرم «${label}» معیار امتیازی ندارد.` });
    if (s.kind === 'council' && (s.acceptScore === null || s.conditionalScore === null)) out.push({ kind: s.kind, message: 'آستانه‌های پذیرش شورا تعیین نشده است.' });
  }
  return out;
}

/** Thresholds must sit on the chosen form's scale. Returns a message per stage kind. */
export function thresholdProblems(stages: AdmissionStageInput[], forms: Map<string, Pick<StageFormRef, 'scale'>>): Partial<Record<AdmissionStageKind, string>> {
  const out: Partial<Record<AdmissionStageKind, string>> = {};
  for (const s of stages) {
    const f = s.formVersionId ? forms.get(s.formVersionId) : undefined;
    const values = [s.passScore, s.acceptScore, s.conditionalScore].filter((x): x is number => x !== null);
    if (!values.length) continue;
    if (!f) {
      out[s.kind] = 'برای تعیین آستانه، اول فرم را انتخاب کنید.';
      continue;
    }
    if (values.some((x) => x < f.scale.min || x > f.scale.max)) out[s.kind] = `آستانه باید بین ${f.scale.min.toLocaleString('fa-IR')} و ${f.scale.max.toLocaleString('fa-IR')} باشد (مقیاس فرم).`;
  }
  return out;
}
