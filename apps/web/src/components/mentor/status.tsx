import { MENTOR_ROLE_LABELS, type MentorAssignment } from '@radar/contracts';
import { Badge } from '@radar/ui';
import { scoreText } from '@/components/coach/bits';

/** Stage and where it stands: «ارزیابی زبان · تازه» / «… · پیش‌نویس شما» / «… · ثبت شد ۴ از ۵». */
export function AssignmentStatus({ a }: { a: MentorAssignment }) {
  if (a.status === 'submitted') {
    return (
      <Badge tone={a.passed === false ? 'warning' : 'success'} dot className="whitespace-nowrap">
        {a.score === null ? 'ثبت شد' : `${scoreText(a.score, a.scale)}${a.passed === false ? ' · زیر حد نصاب' : ''}`}
      </Badge>
    );
  }
  if (a.status === 'draft') return <Badge tone="primary" dot className="whitespace-nowrap">پیش‌نویس شما</Badge>;
  if (a.status === 'taken') return <Badge tone="neutral" dot className="whitespace-nowrap">در دست همکار</Badge>;
  return <Badge tone="primary" className="whitespace-nowrap">منتظر شما</Badge>;
}

export function roleLabel(a: MentorAssignment): string {
  return MENTOR_ROLE_LABELS[a.role];
}
