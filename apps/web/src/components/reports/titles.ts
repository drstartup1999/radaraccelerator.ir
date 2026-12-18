import { JALALI_MONTHS, ymdToJalali, type ReportRow } from '@radar/contracts';
import { toPersianDigits } from '@/lib/format';

/** Page title of a report; plain function so server pages can use it. Recurring reports name their period's due day. */
export function reportTitle(r: Pick<ReportRow, 'activityTitle' | 'dueOn' | 'periods'>): string {
  if (r.periods <= 1) return r.activityTitle;
  const j = ymdToJalali(r.dueOn);
  return `${r.activityTitle} (مهلت ${toPersianDigits(`${j.jd} ${JALALI_MONTHS[j.jm - 1]} ${j.jy}`)})`;
}
