import type { AccessState } from '@radar/contracts';
import { Badge } from '@radar/ui';
import { Archive, Eye, Lock, SlidersHorizontal } from 'lucide-react';

export const STATE_LABEL: Record<Exclude<AccessState, 'hidden'>, string> = {
  active: 'فعال',
  limited: 'دسترسی محدود',
  preview: 'پیش‌نمایش',
  locked: 'قفل',
  archived: 'بایگانی، فقط مشاهده',
};

const ICON = { limited: SlidersHorizontal, preview: Eye, locked: Lock, archived: Archive } as const;
const TONE = { limited: 'primary', preview: 'neutral', locked: 'neutral', archived: 'neutral' } as const;

export function StateIcon({ state, className }: { state: Exclude<AccessState, 'hidden'>; className?: string }) {
  if (state === 'active') return null;
  const Icon = ICON[state];
  return (
    <span title={STATE_LABEL[state]} className={className}>
      <Icon className="size-3.5" aria-hidden />
      <span className="sr-only">{STATE_LABEL[state]}</span>
    </span>
  );
}

export function StateBadge({ state }: { state: Exclude<AccessState, 'hidden'> }) {
  if (state === 'active') return <Badge tone="success" dot>{STATE_LABEL.active}</Badge>;
  const Icon = ICON[state];
  return (
    <Badge tone={TONE[state]}>
      <Icon className="size-3" aria-hidden />
      {STATE_LABEL[state]}
    </Badge>
  );
}
