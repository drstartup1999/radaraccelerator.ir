import { COUNCIL_OUTCOME_LABELS, type CouncilOutcome } from '@radar/contracts';
import { Badge } from '@radar/ui';

const TONE: Record<CouncilOutcome, 'success' | 'warning' | 'danger'> = { accepted: 'success', conditional: 'warning', rejected: 'danger' };

/** Outcome of the council's averaged score; «بدون آستانه» when the admin set no accept threshold (decided in 5.5). */
export function OutcomeBadge({ outcome, className }: { outcome: CouncilOutcome | null; className?: string }) {
  if (!outcome) return <Badge tone="neutral" className={className}>آستانه تعیین نشده</Badge>;
  return (
    <Badge tone={TONE[outcome]} dot className={`whitespace-nowrap ${className ?? ''}`}>
      {COUNCIL_OUTCOME_LABELS[outcome]}
    </Badge>
  );
}
