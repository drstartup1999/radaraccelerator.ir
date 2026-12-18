import { Badge, cn } from '@radar/ui';
import { Check } from 'lucide-react';
import { toPersianDigits } from '@/lib/format';

type Step = { kind: string; label: string; state: 'done' | 'current' | 'upcoming' };

/** Admission stages as the company sees them: names and where it is, never a score (P-38). */
export function StageSteps({ stages }: { stages: Step[] }) {
  return (
    <ol className="divide-y divide-border">
      {stages.map((s, i) => (
        <li key={s.kind} className="flex items-center gap-4 px-5 py-4" aria-current={s.state === 'current' ? 'step' : undefined}>
          <span
            className={cn(
              'grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold',
              s.state === 'done' ? 'bg-primary text-on-primary' : s.state === 'current' ? 'border-2 border-primary text-link' : 'border border-border-strong text-muted',
            )}
          >
            {s.state === 'done' ? <Check className="size-4" aria-hidden /> : toPersianDigits(String(i + 1))}
          </span>
          <span className={cn('min-w-0 flex-1 font-medium', s.state === 'upcoming' ? 'text-muted' : 'text-text-strong')}>{s.label}</span>
          {s.state === 'done' ? <Badge tone="success" dot>انجام شد</Badge> : s.state === 'current' ? <Badge tone="primary" dot>در حال بررسی</Badge> : null}
        </li>
      ))}
    </ol>
  );
}
