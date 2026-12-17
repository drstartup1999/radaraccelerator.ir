import { enrollmentStateLabel, type LifecycleLevel, type LifecycleSubStatus, type PersonRef } from '@radar/contracts';
import { Badge } from '@radar/ui';

export const COMPANIES_BASE = '/admin/companies';
export const companyHref = (id: string) => `${COMPANIES_BASE}/${id}`;

type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

function stateTone(level: LifecycleLevel, sub: LifecycleSubStatus): Tone {
  if (sub === 'rejected') return 'danger';
  if (sub === 'withdrawn') return 'warning';
  if (sub === 'graduated') return 'neutral';
  return level === 'accepted' ? 'success' : level === 'applicant' ? 'primary' : 'neutral';
}

export function EnrollmentBadge({ level, subStatus }: { level: LifecycleLevel; subStatus: LifecycleSubStatus }) {
  return (
    <Badge dot tone={stateTone(level, subStatus)} className="whitespace-nowrap">
      {enrollmentStateLabel(level, subStatus)}
    </Badge>
  );
}

/** «الف و ب»، «الف، ب و ج». */
export function joinNames(people: PersonRef[]): string {
  const names = people.map((p) => p.fullName);
  if (names.length < 2) return names[0] ?? '';
  return `${names.slice(0, -1).join('، ')} و ${names.at(-1)}`;
}
