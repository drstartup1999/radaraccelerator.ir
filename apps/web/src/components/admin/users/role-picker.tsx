'use client';

import { ASSIGNABLE_ROLES, PRIVILEGED_ROLES, ROLE_LABELS, type AssignableRole } from '@radar/contracts';
import { cn } from '@radar/ui';
import { Check, Lock } from 'lucide-react';

const ROLE_HINTS: Record<AssignableRole, string> = {
  coach: 'فضای کاری کوچ',
  mentor: 'فضای کاری منتور و ارزیاب',
  evaluator: 'ارزیابی متقاضیان در فضای منتور و ارزیاب',
  council: 'فضای کاری شورای راهبردی',
  admin: 'پنل ادمین، فقط بخش‌هایی که پروفایل مجوزش اجازه می‌دهد',
  super_admin: 'همه‌ی بخش‌های پنل ادمین، بدون محدودیت',
};

/** Checkbox cards for the assignable roles. Roles the current admin may not change are shown locked. */
export function RolePicker({ value, onChange, canPrivileged, canSuper, invalid, describedBy }: {
  value: AssignableRole[];
  onChange: (next: AssignableRole[]) => void;
  canPrivileged: boolean;
  canSuper: boolean;
  invalid?: boolean;
  describedBy?: string;
}) {
  const locked = (r: AssignableRole) => (r === 'super_admin' ? !canSuper : PRIVILEGED_ROLES.includes(r) && !canPrivileged);
  return (
    <fieldset aria-describedby={describedBy} aria-invalid={invalid || undefined}>
      <legend className="sr-only">نقش‌ها</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {ASSIGNABLE_ROLES.map((r) => {
          const on = value.includes(r);
          const off = locked(r);
          return (
            <label
              key={r}
              className={cn(
                'relative flex min-h-[68px] cursor-pointer items-start gap-3 rounded-control border p-3 transition-colors',
                on ? 'border-primary bg-primary-soft/60' : 'border-border-strong bg-surface hover:border-link',
                off && 'cursor-not-allowed opacity-60 hover:border-border-strong',
                invalid && !on && 'border-danger/50',
              )}
            >
              <input
                type="checkbox"
                className="peer sr-only"
                checked={on}
                disabled={off}
                onChange={() => onChange(on ? value.filter((x) => x !== r) : [...value, r])}
              />
              <span className={cn('mt-0.5 grid size-5 shrink-0 place-items-center rounded-[6px] border peer-focus-visible:ring-[3px] peer-focus-visible:ring-[color-mix(in_oklab,var(--color-focus)_30%,transparent)]', on ? 'border-primary bg-primary text-black' : 'border-border-strong bg-surface')}>
                {on ? <Check className="size-3.5" aria-hidden /> : null}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 font-medium text-text-strong">
                  {ROLE_LABELS[r]}
                  {off ? <Lock className="size-3.5 text-muted" aria-label="برای تغییر این نقش مجوز ندارید" /> : null}
                </span>
                <span className="mt-0.5 block text-[13px] leading-5 text-muted">{ROLE_HINTS[r]}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
