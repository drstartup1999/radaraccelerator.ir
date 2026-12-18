import { z } from 'zod';
import { DOCUMENT_FILE_KINDS, MAX_UPLOAD_MB } from './files.js';

/**
 * Form & assessment builder (Admin spec §4.5) and reusable templates (§10.5).
 * A template keeps an editable draft; publishing freezes it as a numbered version. Activities, submitted
 * forms and evaluations point at a version, so later edits never change them (snapshots).
 */

export const FORM_PURPOSES = [
  'application',
  'cv_review',
  'interview',
  'language',
  'business_knowledge',
  'council',
  'company_report',
  'staff_evaluation',
  'project_evaluation',
  'course_assessment',
  'other',
] as const;
export type FormPurpose = (typeof FORM_PURPOSES)[number];
/** The uses Admin spec §4.5 lists, in its order. */
export const FORM_PURPOSE_LABELS: Record<FormPurpose, string> = {
  application: 'درخواست پذیرش',
  cv_review: 'ارزیابی رزومه',
  interview: 'مصاحبه و ارزیابی',
  language: 'ارزیابی زبان',
  business_knowledge: 'ارزیابی دانش کسب‌وکار',
  council: 'ارزیابی شورای راهبردی',
  company_report: 'گزارش شرکت',
  staff_evaluation: 'ارزیابی کوچ و منتور',
  project_evaluation: 'ارزیابی پروژه',
  course_assessment: 'آزمون دوره',
  other: 'سایر',
};

export const FORM_TEMPLATE_STATUSES = ['active', 'archived'] as const;
export type FormTemplateStatus = (typeof FORM_TEMPLATE_STATUSES)[number];
export const FORM_TEMPLATE_STATUS_LABELS: Record<FormTemplateStatus, string> = { active: 'فعال', archived: 'بایگانی‌شده' };

export const FIELD_TYPES = ['short_text', 'long_text', 'number', 'email', 'date', 'single_choice', 'multi_choice', 'yes_no', 'file', 'score'] as const;
export type FieldType = (typeof FIELD_TYPES)[number];
export const FIELD_TYPE_LABELS: Record<FieldType, { label: string; hint: string }> = {
  short_text: { label: 'متن کوتاه', hint: 'نام، عنوان، یک خط' },
  long_text: { label: 'متن بلند', hint: 'توضیح چندخطی' },
  number: { label: 'عدد', hint: 'با کمینه و بیشینه' },
  email: { label: 'ایمیل', hint: 'نشانی ایمیل معتبر' },
  date: { label: 'تاریخ', hint: 'تاریخ شمسی' },
  single_choice: { label: 'یک گزینه', hint: 'انتخاب یکی از چند' },
  multi_choice: { label: 'چند گزینه', hint: 'انتخاب چند مورد' },
  yes_no: { label: 'بله / خیر', hint: 'پاسخ دوحالته' },
  file: { label: 'فایل', hint: 'بارگذاری مدرک' },
  score: { label: 'معیار امتیازی', hint: 'امتیاز روی مقیاس، با وزن' },
};

export const FORM_LIMITS = { sections: 20, fieldsPerSection: 40, options: 30 } as const;

const id = z.string().regex(/^[a-z0-9]{4,24}$/, 'شناسه‌ی نامعتبر.');
const label = (max: number, what: string) => z.string().trim().min(1, `${what} را بنویسید.`).max(max, `${what} حداکثر ${max} نویسه است.`);
const optionalText = (max: number) => z.string().trim().max(max, `حداکثر ${max} نویسه.`).optional();

export const fieldOptionSchema = z.object({ id, label: label(120, 'متن گزینه') });

export const formFieldSchema = z
  .object({
    id,
    type: z.enum(FIELD_TYPES),
    label: label(200, 'عنوان پرسش'),
    help: optionalText(400),
    required: z.boolean(),
    /** Text fields. */
    maxLength: z.number().int().min(1).max(10_000).optional(),
    /** Number fields. */
    min: z.number().optional(),
    max: z.number().optional(),
    /** Choice fields. */
    options: z.array(fieldOptionSchema).max(FORM_LIMITS.options).optional(),
    /** File fields: accepted kinds, how many files, and the size limit per file (P-35). */
    fileKinds: z.array(z.enum(DOCUMENT_FILE_KINDS)).max(DOCUMENT_FILE_KINDS.length).optional(),
    maxFiles: z.number().int().min(1, 'دست‌کم یک فایل.').max(10, 'حداکثر ۱۰ فایل.').optional(),
    maxSizeMb: z.number().int().min(1, 'دست‌کم ۱ مگابایت.').max(MAX_UPLOAD_MB, `حداکثر ${MAX_UPLOAD_MB.toLocaleString('fa-IR')} مگابایت.`).optional(),
    /** Score fields: share of this criterion in the weighted average. */
    weight: z.number().positive('وزن باید بیشتر از صفر باشد.').max(100, 'وزن حداکثر ۱۰۰ است.').optional(),
  })
  .superRefine((f, ctx) => {
    if ((f.type === 'single_choice' || f.type === 'multi_choice') && (f.options?.length ?? 0) < 2) {
      ctx.addIssue({ code: 'custom', path: ['options'], message: 'دست‌کم دو گزینه لازم است.' });
    }
    if (f.type === 'file' && !f.fileKinds?.length) {
      ctx.addIssue({ code: 'custom', path: ['fileKinds'], message: 'دست‌کم یک نوع فایل را انتخاب کنید.' });
    }
    if (f.type === 'number' && f.min !== undefined && f.max !== undefined && f.max < f.min) {
      ctx.addIssue({ code: 'custom', path: ['max'], message: 'بیشینه باید از کمینه بزرگ‌تر باشد.' });
    }
  });
export type FormField = z.infer<typeof formFieldSchema>;

export const formSectionSchema = z.object({
  id,
  title: label(120, 'عنوان بخش'),
  description: optionalText(600),
  fields: z.array(formFieldSchema).max(FORM_LIMITS.fieldsPerSection, `هر بخش حداکثر ${FORM_LIMITS.fieldsPerSection} پرسش دارد.`),
});
export type FormSection = z.infer<typeof formSectionSchema>;

/** Scale every score field is rated on. The overall score is the weighted average of the criteria. */
export const scoringSchema = z
  .object({
    min: z.number().int().min(0).max(10),
    max: z.number().int().min(1).max(100),
  })
  .refine((s) => s.max > s.min, { message: 'بیشینه‌ی مقیاس باید از کمینه بزرگ‌تر باشد.', path: ['max'] });
export type Scoring = z.infer<typeof scoringSchema>;

export const formDefinitionSchema = z
  .object({
    sections: z.array(formSectionSchema).max(FORM_LIMITS.sections),
    scoring: scoringSchema,
  })
  .superRefine((d, ctx) => {
    const seen = new Set<string>();
    d.sections.forEach((s, si) =>
      s.fields.forEach((f, fi) => {
        if (seen.has(f.id)) ctx.addIssue({ code: 'custom', path: ['sections', si, 'fields', fi, 'id'], message: 'شناسه‌ی تکراری.' });
        seen.add(f.id);
      }),
    );
  });
export type FormDefinition = z.infer<typeof formDefinitionSchema>;

export const EMPTY_FORM_DEFINITION: FormDefinition = { sections: [], scoring: { min: 1, max: 5 } };

/** What must hold before a draft can be published as a version. */
export function publishProblems(d: FormDefinition): string[] {
  const problems: string[] = [];
  const fields = d.sections.flatMap((s) => s.fields);
  if (!fields.length) problems.push('فرم هنوز پرسشی ندارد.');
  d.sections.forEach((s) => {
    if (!s.fields.length) problems.push(`بخش «${s.title}» خالی است.`);
  });
  return problems;
}

export const allFields = (d: FormDefinition) => d.sections.flatMap((s) => s.fields);
export const scoreFields = (d: FormDefinition) => allFields(d).filter((f) => f.type === 'score');

// ── answers ─────────────────────────────────────────────────────────────────

export type AnswerValue = string | number | boolean | string[] | null;
export type Answers = Record<string, AnswerValue>;

/** Numbers in messages people read are shown in Persian digits. */
const fa = (n: number) => n.toLocaleString('fa-IR', { useGrouping: false });

const empty = (v: AnswerValue | undefined) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

/**
 * Checks answers against a form version: required fields, types, option ids, ranges. Returns a message
 * per field id (empty = valid). Used by the preview now and by every form submission later.
 */
export function validateAnswers(d: FormDefinition, answers: Answers): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of allFields(d)) {
    const v = answers[f.id];
    if (empty(v)) {
      if (f.required) errors[f.id] = 'به این پرسش پاسخ دهید.';
      continue;
    }
    switch (f.type) {
      case 'short_text':
      case 'long_text':
        if (typeof v !== 'string') errors[f.id] = 'پاسخ نامعتبر است.';
        else if (v.length > (f.maxLength ?? (f.type === 'short_text' ? 200 : 5000))) errors[f.id] = `حداکثر ${fa(f.maxLength ?? (f.type === 'short_text' ? 200 : 5000))} نویسه.`;
        break;
      case 'email':
        if (typeof v !== 'string' || !z.email().safeParse(v).success) errors[f.id] = 'ایمیل معتبر نیست.';
        break;
      case 'number':
        if (typeof v !== 'number' || !Number.isFinite(v)) errors[f.id] = 'یک عدد وارد کنید.';
        else if (f.min !== undefined && v < f.min) errors[f.id] = `کمترین مقدار ${fa(f.min)} است.`;
        else if (f.max !== undefined && v > f.max) errors[f.id] = `بیشترین مقدار ${fa(f.max)} است.`;
        break;
      case 'date':
        if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) errors[f.id] = 'تاریخ معتبر نیست.';
        break;
      case 'single_choice':
        if (typeof v !== 'string' || !f.options?.some((o) => o.id === v)) errors[f.id] = 'یکی از گزینه‌ها را انتخاب کنید.';
        break;
      case 'multi_choice':
        if (!Array.isArray(v) || v.some((x) => !f.options?.some((o) => o.id === x))) errors[f.id] = 'گزینه‌ی نامعتبر.';
        break;
      case 'yes_no':
        if (typeof v !== 'boolean') errors[f.id] = 'بله یا خیر را انتخاب کنید.';
        break;
      case 'file':
        if (!Array.isArray(v) || v.some((x) => typeof x !== 'string' || !/^[0-9a-f-]{36}$/.test(x))) errors[f.id] = 'فایل نامعتبر است.';
        else if (v.length > (f.maxFiles ?? 1)) errors[f.id] = `حداکثر ${fa(f.maxFiles ?? 1)} فایل.`;
        break;
      case 'score':
        if (typeof v !== 'number' || !Number.isInteger(v) || v < d.scoring.min || v > d.scoring.max) errors[f.id] = `امتیاز بین ${fa(d.scoring.min)} و ${fa(d.scoring.max)}.`;
        break;
    }
  }
  return errors;
}

/**
 * Weighted average of the answered score criteria, rounded to two decimals; null when none is answered.
 * Thresholds that turn this into an outcome belong to the activity using the form (e.g. admission, 3.4).
 */
export function weightedScore(d: FormDefinition, answers: Answers): { score: number | null; answered: number; total: number } {
  const criteria = scoreFields(d);
  let sum = 0;
  let weights = 0;
  let answered = 0;
  for (const f of criteria) {
    const v = answers[f.id];
    if (typeof v !== 'number') continue;
    const w = f.weight ?? 1;
    sum += v * w;
    weights += w;
    answered += 1;
  }
  return { score: weights ? Math.round((sum / weights) * 100) / 100 : null, answered, total: criteria.length };
}

// ── API shapes ──────────────────────────────────────────────────────────────

const name = z
  .string()
  .transform((v) => v.replace(/\s+/g, ' ').trim())
  .pipe(z.string().min(3, 'نام قالب را کامل بنویسید.').max(120, 'نام قالب حداکثر ۱۲۰ نویسه است.'));
const description = z
  .string()
  .transform((v) => v.trim())
  .pipe(z.string().max(600, 'توضیح حداکثر ۶۰۰ نویسه است.'))
  .transform((v) => (v === '' ? null : v));

export const templateQuerySchema = z.object({
  q: z.string().trim().max(80).optional().default(''),
  purpose: z.enum([...FORM_PURPOSES, 'all']).optional().default('all'),
  status: z.enum([...FORM_TEMPLATE_STATUSES, 'all']).optional().default('active'),
});
export type TemplateQuery = z.output<typeof templateQuerySchema>;

export const createTemplateSchema = z.object({
  name,
  purpose: z.enum(FORM_PURPOSES),
  description,
  /** Copy the draft of another template (duplicate). */
  copyOf: z.uuid().optional(),
});
export type CreateTemplateInput = z.input<typeof createTemplateSchema>;

export const updateTemplateInfoSchema = z.object({ name, purpose: z.enum(FORM_PURPOSES), description, expectedUpdatedAt: z.iso.datetime({ offset: true }) });
export const saveDraftSchema = z.object({ definition: formDefinitionSchema, expectedUpdatedAt: z.iso.datetime({ offset: true }) });
export const publishVersionSchema = z.object({
  note: z.string().trim().max(300, 'یادداشت حداکثر ۳۰۰ نویسه است.').optional().default(''),
  expectedUpdatedAt: z.iso.datetime({ offset: true }),
});
export const templateStatusSchema = z.object({ status: z.enum(FORM_TEMPLATE_STATUSES), expectedUpdatedAt: z.iso.datetime({ offset: true }) });

export interface FormVersionSummary {
  id: string;
  number: number;
  note: string | null;
  publishedAt: string;
  publishedBy: { id: string; fullName: string } | null;
  fieldCount: number;
}

export interface FormTemplateRow {
  id: string;
  name: string;
  purpose: FormPurpose;
  description: string | null;
  status: FormTemplateStatus;
  latestVersion: number | null;
  /** The draft differs from the latest version (or nothing is published yet). */
  unpublishedChanges: boolean;
  fieldCount: number;
  updatedAt: string;
}

export interface FormTemplateDetail extends FormTemplateRow {
  draft: FormDefinition;
  versions: FormVersionSummary[];
}

export interface FormVersionView extends FormVersionSummary {
  templateId: string;
  templateName: string;
  purpose: FormPurpose;
  definition: FormDefinition;
}

/** Short random id for sections, fields and options (stable keys for answers). */
export function newFormId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < 10; i += 1) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}
