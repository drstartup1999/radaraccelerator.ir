'use client';

import { Field, Input } from '@radar/ui';

/** Iranian mobile number, typed in Persian or Latin digits; normalised before it is sent. */
export function MobileField({ value, onChange, error, autoFocus, required }: { value: string; onChange: (v: string) => void; error?: string; autoFocus?: boolean; required?: boolean }) {
  return (
    <Field id="mobile" label="شماره‌ی موبایل" hint="مثال: ۰۹۱۲۳۴۵۶۷۸۹" error={error} required={required}>
      <Input
        id="mobile"
        name="mobile"
        dir="ltr"
        inputMode="numeric"
        autoComplete="tel"
        placeholder="0912 345 6789"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error || undefined}
        aria-describedby={error ? 'mobile-error' : 'mobile-hint'}
        className="text-start text-lg tracking-wider"
        autoFocus={autoFocus}
        aria-required={required || undefined}
      />
    </Field>
  );
}
