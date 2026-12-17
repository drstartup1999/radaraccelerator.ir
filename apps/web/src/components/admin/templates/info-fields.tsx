'use client';

import { FORM_PURPOSES, FORM_PURPOSE_LABELS, type FormPurpose } from '@radar/contracts';
import { Field, Input, Select, Textarea } from '@radar/ui';

export type InfoValue = { name: string; purpose: FormPurpose | ''; description: string };
export type InfoErrors = Partial<Record<keyof InfoValue, string>>;

/** Name, use and description: shared by «new template» and the template's settings. */
export function InfoFields({ value, onChange, errors, disabled }: { value: InfoValue; onChange: (v: InfoValue) => void; errors: InfoErrors; disabled?: boolean }) {
  return (
    <div className="space-y-5">
      <Field id="tpl-name" label="نام قالب" hint="نامی که در فهرست قالب‌ها و هنگام انتخاب در برنامه دیده می‌شود." error={errors.name} required>
        <Input id="tpl-name" value={value.name} maxLength={120} onChange={(e) => onChange({ ...value, name: e.target.value })} disabled={disabled} aria-invalid={!!errors.name || undefined} />
      </Field>
      <Field id="tpl-purpose" label="کاربرد" hint="برای پیدا کردن قالب در فعالیت مناسب. بعداً هم قابل تغییر است." error={errors.purpose} required>
        <Select id="tpl-purpose" value={value.purpose} onChange={(e) => onChange({ ...value, purpose: e.target.value as FormPurpose })} disabled={disabled} aria-invalid={!!errors.purpose || undefined}>
          <option value="" disabled>انتخاب کنید</option>
          {FORM_PURPOSES.map((p) => (
            <option key={p} value={p}>{FORM_PURPOSE_LABELS[p]}</option>
          ))}
        </Select>
      </Field>
      <Field id="tpl-desc" label="توضیح" hint="برای همکاران: این قالب کجا و چطور به کار می‌رود." error={errors.description} optional>
        <Textarea id="tpl-desc" value={value.description} maxLength={600} onChange={(e) => onChange({ ...value, description: e.target.value })} disabled={disabled} className="min-h-24" />
      </Field>
    </div>
  );
}

export function checkInfo(v: InfoValue): InfoErrors {
  const e: InfoErrors = {};
  const name = v.name.replace(/\s+/g, ' ').trim();
  if (name.length < 3) e.name = 'نام قالب را کامل بنویسید.';
  if (!v.purpose) e.purpose = 'کاربرد قالب را انتخاب کنید.';
  return e;
}
