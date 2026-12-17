import { cn } from './cn';

export function ProgressBar({ value, label, className }: { value: number; label: string; className?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={className}>
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted">{label}</span>
        <span className="tabular font-semibold text-text-strong">{`${v.toLocaleString('fa-IR')}٪`}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-primary" style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}

export type StepState = 'done' | 'current' | 'todo';

/**
 * Geometric signature (D-12): phases as chevrons pointing in reading direction (RTL → left).
 * State is shown by fill AND by text (screen-reader label + bold current), not colour alone.
 * surface="ink" for use on the dark phase card; "plain" on normal surfaces.
 */
export function ChevronSteps({ steps, current, surface = 'plain', className }: { steps: string[]; current: number; surface?: 'plain' | 'ink'; className?: string }) {
  return (
    <ol className={cn('relative flex gap-1', className)} aria-label="مراحل">
      {steps.map((label, i) => {
        const state: StepState = i < current ? 'done' : i === current ? 'current' : 'todo';
        return (
          <li
            key={label}
            aria-current={state === 'current' ? 'step' : undefined}
            className={cn(
              'flex h-12 min-w-0 flex-1 items-center justify-center px-4 text-[13px] font-semibold md:px-6',
              state === 'done' && 'bg-primary text-on-primary',
              state === 'current' && (surface === 'ink' ? 'bg-white text-black' : 'bg-text-strong text-bg'),
              state === 'todo' && (surface === 'ink' ? 'bg-white/10 text-white/70' : 'bg-surface-2 text-muted'),
            )}
            style={{
              clipPath:
                i === 0
                  ? 'polygon(100% 0, 14px 0, 0 50%, 14px 100%, 100% 100%)'
                  : 'polygon(100% 0, 14px 0, 0 50%, 14px 100%, 100% 100%, calc(100% - 14px) 50%)',
            }}
          >
            <span className="truncate">{label}</span>
            <span className="sr-only">{state === 'done' ? ' (انجام شد)' : state === 'current' ? ' (مرحله‌ی فعلی)' : ' (پیش رو)'}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Calm phase bar for dense panels: thin segments + labels. */
export function PhaseBar({ steps, current, className }: { steps: string[]; current: number; className?: string }) {
  return (
    <ol className={cn('grid gap-2', className)} style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
      {steps.map((label, i) => (
        <li key={label} aria-current={i === current ? 'step' : undefined} className="min-w-0">
          <div className={cn('h-1.5 rounded-full', i < current ? 'bg-primary' : i === current ? 'bg-[linear-gradient(to_left,var(--color-primary)_50%,var(--color-surface-2)_50%)]' : 'bg-surface-2')} />
          <div className={cn('mt-2 truncate text-xs', i === current ? 'font-semibold text-text-strong' : 'text-muted')}>{label}</div>
        </li>
      ))}
    </ol>
  );
}
