import { DEFAULT_UPLOAD_MB, FIELD_TYPE_LABELS, newFormId, type FieldType, type FormField } from '@radar/contracts';
import { AlignRight, AtSign, CalendarDays, CircleDot, FileUp, Gauge, Hash, ListChecks, ToggleLeft, Type, type LucideIcon } from 'lucide-react';

export const FIELD_ICONS: Record<FieldType, LucideIcon> = {
  short_text: Type,
  long_text: AlignRight,
  number: Hash,
  email: AtSign,
  date: CalendarDays,
  single_choice: CircleDot,
  multi_choice: ListChecks,
  yes_no: ToggleLeft,
  file: FileUp,
  score: Gauge,
};

/** Palette groups, so the most used kinds come first and scoring stands apart. */
export const FIELD_GROUPS: { label: string; types: FieldType[] }[] = [
  { label: 'پاسخ متنی', types: ['short_text', 'long_text', 'number', 'email', 'date'] },
  { label: 'انتخابی', types: ['single_choice', 'multi_choice', 'yes_no'] },
  { label: 'مدرک', types: ['file'] },
  { label: 'ارزیابی', types: ['score'] },
];

export const isChoice = (t: FieldType) => t === 'single_choice' || t === 'multi_choice';

export function newField(type: FieldType): FormField {
  const f: FormField = { id: newFormId(), type, label: type === 'score' ? 'معیار بی‌عنوان' : 'پرسش بی‌عنوان', required: type === 'score' };
  if (isChoice(type)) f.options = [{ id: newFormId(), label: 'گزینه‌ی ۱' }, { id: newFormId(), label: 'گزینه‌ی ۲' }];
  if (type === 'score') f.weight = 1;
  if (type === 'file') Object.assign(f, { fileKinds: ['pdf'], maxFiles: 1, maxSizeMb: DEFAULT_UPLOAD_MB });
  return f;
}

/** Changing a question's type keeps what still applies and fills what the new type needs. */
export function retype(f: FormField, type: FieldType): FormField {
  const next: FormField = { id: f.id, type, label: f.label, help: f.help, required: f.required };
  if (isChoice(type)) next.options = f.options?.length ? f.options : newField(type).options;
  if (type === 'score') next.weight = f.weight ?? 1;
  if (type === 'number') Object.assign(next, { min: f.min, max: f.max });
  if (type === 'short_text' || type === 'long_text') next.maxLength = f.maxLength;
  if (type === 'file') Object.assign(next, { fileKinds: f.fileKinds?.length ? f.fileKinds : ['pdf'], maxFiles: f.maxFiles ?? 1, maxSizeMb: f.maxSizeMb ?? DEFAULT_UPLOAD_MB });
  return next;
}

export const typeLabel = (t: FieldType) => FIELD_TYPE_LABELS[t].label;
