import { PROGRAM_STATUS_LABELS, ymdToJalali, JALALI_MONTHS, type AdminProgramRow, type ProgramStatus } from '@radar/contracts';
import { Badge } from '@radar/ui';
import { formatNumber, toPersianDigits } from '@/lib/format';

export const PROGRAMS_BASE = '/admin/programs';
export const programHref = (id: string) => `${PROGRAMS_BASE}/${id}`;
export const setupHref = (id: string, step: string) => `${PROGRAMS_BASE}/${id}/setup?step=${step}`;

const TONES: Record<ProgramStatus, 'neutral' | 'primary' | 'success' | 'warning'> = {
  draft: 'neutral',
  upcoming: 'primary',
  ongoing: 'success',
  completed: 'neutral',
  archived: 'warning',
};

export function ProgramStatusBadge({ status }: { status: ProgramStatus }) {
  return <Badge dot tone={TONES[status]} className="whitespace-nowrap">{PROGRAM_STATUS_LABELS[status]}</Badge>;
}

/** «۱ دی ۱۴۰۵» from a Gregorian calendar day. */
export function jalaliDay(ymd: string | null, withYear = true): string | null {
  if (!ymd) return null;
  const j = ymdToJalali(ymd);
  return toPersianDigits(`${j.jd} ${JALALI_MONTHS[j.jm - 1]}${withYear ? ` ${j.jy}` : ''}`);
}

/** «۱ تا ۳۰ دی ۱۴۰۵»، «۲۵ آذر تا ۱۰ دی ۱۴۰۵»، or null. */
export function dayRange(from: string | null, to: string | null): string | null {
  if (!from && !to) return null;
  if (!from) return `تا ${jalaliDay(to)}`;
  if (!to) return `از ${jalaliDay(from)}`;
  const a = ymdToJalali(from);
  const b = ymdToJalali(to);
  if (a.jy === b.jy && a.jm === b.jm) return toPersianDigits(`${a.jd} تا ${b.jd} ${JALALI_MONTHS[b.jm - 1]} ${b.jy}`);
  if (a.jy === b.jy) return `${jalaliDay(from, false)} تا ${jalaliDay(to)}`;
  return `${jalaliDay(from)} تا ${jalaliDay(to)}`;
}

export function priceText(priceIrr: number | null): string {
  if (priceIrr === null) return 'تعیین نشده';
  if (priceIrr === 0) return 'رایگان';
  return `${formatNumber(Math.round(priceIrr / 10))} تومان`;
}

export function leadsText(p: Pick<AdminProgramRow, 'leads'>): string {
  if (!p.leads.length) return 'بدون مسئول';
  return p.leads.length > 1 ? `${p.leads[0]!.fullName} و ${formatNumber(p.leads.length - 1)} نفر دیگر` : p.leads[0]!.fullName;
}
