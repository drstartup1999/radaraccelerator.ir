import type { ReactNode } from 'react';
import { cn } from './cn';

const TONES = {
  info: 'border-[color-mix(in_oklab,var(--color-primary)_40%,transparent)] bg-primary-soft',
  success: 'border-[color-mix(in_oklab,var(--color-success)_35%,transparent)] bg-success-soft',
  warning: 'border-[color-mix(in_oklab,var(--color-warning)_35%,transparent)] bg-warning-soft',
  danger: 'border-[color-mix(in_oklab,var(--color-danger)_35%,transparent)] bg-danger-soft',
} as const;
const ICON_TONE = { info: 'text-link', success: 'text-success', warning: 'text-warning', danger: 'text-danger' } as const;

export interface AlertProps {
  tone?: keyof typeof TONES;
  title: string;
  children?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** Inline message. Tone is carried by icon + title text too, never colour alone. */
export function Alert({ tone = 'info', title, children, icon, action, className }: AlertProps) {
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-card border p-4', TONES[tone], className)}>
      {icon ? <span className={cn('mt-0.5 shrink-0 [&_svg]:size-5', ICON_TONE[tone])}>{icon}</span> : null}
      <div className="min-w-0 flex-1">
        <div className="font-semibold text-text-strong">{title}</div>
        {children ? <div className="mt-1 text-[14.5px] leading-7 text-text">{children}</div> : null}
      </div>
      {action ? <div className="shrink-0 self-center">{action}</div> : null}
    </div>
  );
}
