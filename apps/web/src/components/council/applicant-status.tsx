import { COUNCIL_MEMBER_STATE_LABELS, type CouncilApplicantRow } from '@radar/contracts';
import { Badge } from '@radar/ui';
import { toPersianDigits } from '@/lib/format';
import { fmtScore } from './bits';
import { OutcomeBadge } from './outcome';

/** Result, or «x از y عضو» with the member's own state. */
export function ApplicantStatus({ r }: { r: CouncilApplicantRow }) {
  if (r.result) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2">
        <OutcomeBadge outcome={r.result.outcome} />
        <span className="tabular text-[13px] font-semibold text-text-strong">{fmtScore(r.result.score)}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Badge tone={r.you === 'submitted' ? 'success' : r.you === 'draft' ? 'primary' : 'neutral'} dot className="whitespace-nowrap">
        شما: {COUNCIL_MEMBER_STATE_LABELS[r.you]}
      </Badge>
      <span className="whitespace-nowrap text-[13px] text-muted">{toPersianDigits(String(r.submitted))} از {toPersianDigits(String(r.members))} عضو</span>
    </span>
  );
}
