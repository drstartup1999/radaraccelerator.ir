import type { ReactNode } from 'react';
import { Card } from './card';
import { cn } from './cn';

export function StatTile({ label, value, hint, marker, className }: { label: string; value: ReactNode; hint?: ReactNode; marker?: ReactNode; className?: string }) {
  return (
    <Card className={cn('p-5', className)}>
      <div className="flex items-center justify-between gap-2 text-sm text-muted">
        <span>{label}</span>
        {marker}
      </div>
      <div className="mt-3 text-[28px] font-bold leading-none text-text-strong tabular">{value}</div>
      {hint ? <div className="mt-2 text-[13px] text-muted">{hint}</div> : null}
    </Card>
  );
}

export function Avatar({ name, size = 40, className }: { name: string; size?: number; className?: string }) {
  // Brackets and quotes (e.g. a "[آزمایشی]" prefix) are not part of anyone's initials.
  const initials = name.replace(/[[\]()«»"'.،]/g, ' ').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('‌');
  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center rounded-full bg-primary-soft font-semibold text-link', className)} style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden>
      {initials}
    </span>
  );
}
