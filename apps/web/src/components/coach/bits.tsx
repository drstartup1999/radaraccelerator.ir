import { COACH_COMPANY_STATUS_LABELS, type CoachCompanyStatus } from '@radar/contracts';
import { Badge } from '@radar/ui';

export const COACH_BASE = '/coach';
export const COACH_COMPANIES = `${COACH_BASE}/companies`;
export const coachCompanyHref = (id: string) => `${COACH_COMPANIES}/${id}`;
export const coachFileBase = (companyId: string) => `/api/coach/companies/${companyId}/files`;

const TONE: Record<CoachCompanyStatus, 'primary' | 'success' | 'neutral' | 'warning'> = { admission: 'primary', active: 'success', graduated: 'neutral', closed: 'warning' };
const SHORT: Record<CoachCompanyStatus, string> = { admission: 'متقاضی', active: 'شرکت‌کننده', graduated: 'فارغ‌التحصیل', closed: 'بسته‌شده' };

export function CoachStatusBadge({ status, long }: { status: CoachCompanyStatus; long?: boolean }) {
  return (
    <Badge dot tone={TONE[status]} className="whitespace-nowrap">
      {long ? COACH_COMPANY_STATUS_LABELS[status] : SHORT[status]}
    </Badge>
  );
}

/** «الف و ب»، «الف، ب و ج». */
export function joinNames(names: string[]): string {
  if (names.length < 2) return names[0] ?? '';
  return `${names.slice(0, -1).join('، ')} و ${names.at(-1)}`;
}

export const COACH_ADMISSION = `${COACH_BASE}/admission`;
export const coachEvaluationHref = (id: string) => `${COACH_ADMISSION}/evaluations/${id}`;

/** «۴٫۲ از ۵» */
export function scoreText(score: number | null, scale: { min: number; max: number } | null): string {
  if (score === null) return '—';
  const v = score.toLocaleString('fa-IR', { maximumFractionDigits: 2 });
  return scale ? `${v} از ${scale.max.toLocaleString('fa-IR')}` : v;
}

export const COACH_MONITORING = `${COACH_BASE}/monitoring`;
export const coachMonitoringHref = (companyId: string) => `${COACH_MONITORING}/${companyId}`;
