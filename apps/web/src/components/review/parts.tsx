import { Badge, cn } from '@radar/ui';
import { Bell, Search } from 'lucide-react';
import type { ReactNode } from 'react';
import { Logo } from '../logo';
import { NAV, SAMPLE } from './sample-data';

export function SampleTag({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded-full border border-dashed border-border-strong px-2.5 py-0.5 text-[11px] text-muted', className)}>
      داده‌ی نمونه
    </span>
  );
}

export function TaskTone({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <Badge tone={tone === 'primary' ? 'primary' : tone === 'warning' ? 'warning' : 'neutral'} dot>
      {children}
    </Badge>
  );
}

/** Mobile top bar shared by all directions (sidebar becomes a drawer below lg). */
export function MobileBar({ className }: { className?: string }) {
  return (
    <div className={cn('flex h-16 items-center justify-between border-b border-border bg-surface px-4 lg:hidden', className)}>
      <Logo compact />
      <div className="flex items-center gap-1 text-muted">
        <Search className="size-5" aria-hidden />
        <Bell className="ms-3 size-5" aria-hidden />
        <span className="ms-3 grid size-8 place-items-center rounded-full bg-primary-soft text-xs font-bold text-link">کن</span>
      </div>
    </div>
  );
}

export function phaseIndex() {
  return SAMPLE.phases.indexOf(SAMPLE.phase.title);
}

export { NAV, SAMPLE };
