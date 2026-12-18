import { JALALI_MONTHS, jalaliMonthLength, jalaliToYmd, tehranYmd, ymdToJalali, zonedParts } from '@radar/contracts';
import { toPersianDigits } from '@/lib/format';

/**
 * Calendar date math on Gregorian `YYYY-MM-DD` days (Tehran days). The calendar system (Jalali or Gregorian)
 * only changes how days are grouped into months and how they are written; the days themselves never move.
 * Weeks start on Saturday in both systems, as in Iran.
 */
export type CalendarSystem = 'jalali' | 'gregorian';
export const VIEWS = ['month', 'week', 'day', 'agenda'] as const;
export type CalendarMode = (typeof VIEWS)[number];
export const VIEW_LABELS: Record<CalendarMode, string> = { month: 'ماه', week: 'هفته', day: 'روز', agenda: 'فهرست' };
export const WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'] as const;
export const WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const;
const GREGORIAN_MONTHS = ['ژانویه', 'فوریه', 'مارس', 'آوریل', 'مه', 'ژوئن', 'ژوئیه', 'اوت', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر'] as const;
/** Days the agenda covers from its first day. */
export const AGENDA_DAYS = 30;

const n = (v: number) => toPersianDigits(String(v));
const pad = (v: number) => String(v).padStart(2, '0');
const utc = (ymd: string) => Date.parse(`${ymd}T00:00:00Z`);
const fromUtc = (t: number) => new Date(t).toISOString().slice(0, 10);

export const today = () => tehranYmd(new Date());
export const addDays = (ymd: string, days: number) => fromUtc(utc(ymd) + days * 86_400_000);
export const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / 86_400_000);
/** 0 = Saturday … 6 = Friday. */
export const weekday = (ymd: string) => (new Date(utc(ymd)).getUTCDay() + 1) % 7;
export const startOfWeek = (ymd: string) => addDays(ymd, -weekday(ymd));

function monthBounds(ymd: string, cal: CalendarSystem): { first: string; last: string } {
  if (cal === 'jalali') {
    const j = ymdToJalali(ymd);
    return { first: jalaliToYmd({ jy: j.jy, jm: j.jm, jd: 1 }), last: jalaliToYmd({ jy: j.jy, jm: j.jm, jd: jalaliMonthLength(j.jy, j.jm) }) };
  }
  const [y, m] = ymd.split('-').map(Number) as [number, number];
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { first: `${y}-${pad(m)}-01`, last: `${y}-${pad(m)}-${pad(days)}` };
}

/** First and last day a view shows, and the month the anchor falls in. */
export function rangeFor(mode: CalendarMode, anchor: string, cal: CalendarSystem): { from: string; to: string; first: string; last: string } {
  const m = monthBounds(anchor, cal);
  switch (mode) {
    case 'month':
      return { from: startOfWeek(m.first), to: addDays(startOfWeek(m.last), 6), ...m };
    case 'week':
      return { from: startOfWeek(anchor), to: addDays(startOfWeek(anchor), 6), ...m };
    case 'day':
      return { from: anchor, to: anchor, ...m };
    case 'agenda':
      return { from: anchor, to: addDays(anchor, AGENDA_DAYS - 1), ...m };
  }
}

/** The anchor one step back or forward. */
export function shift(mode: CalendarMode, anchor: string, dir: 1 | -1, cal: CalendarSystem): string {
  if (mode === 'week') return addDays(anchor, 7 * dir);
  if (mode === 'day') return addDays(anchor, dir);
  if (mode === 'agenda') return addDays(anchor, AGENDA_DAYS * dir);
  const m = monthBounds(anchor, cal);
  return dir === 1 ? addDays(m.last, 1) : monthBounds(addDays(m.first, -1), cal).first;
}

export function dayNumber(ymd: string, cal: CalendarSystem): string {
  return n(cal === 'jalali' ? ymdToJalali(ymd).jd : Number(ymd.slice(8)));
}

export function monthName(ymd: string, cal: CalendarSystem): string {
  if (cal === 'jalali') {
    const j = ymdToJalali(ymd);
    return `${JALALI_MONTHS[j.jm - 1]} ${n(j.jy)}`;
  }
  return `${GREGORIAN_MONTHS[Number(ymd.slice(5, 7)) - 1]} ${n(Number(ymd.slice(0, 4)))}`;
}

/** «۲۷ آذر ۱۴۰۵» or «۱۸ دسامبر ۲۰۲۶». */
export function dateText(ymd: string, cal: CalendarSystem, withYear = true): string {
  if (cal === 'jalali') {
    const j = ymdToJalali(ymd);
    return `${n(j.jd)} ${JALALI_MONTHS[j.jm - 1]}${withYear ? ` ${n(j.jy)}` : ''}`;
  }
  return `${n(Number(ymd.slice(8)))} ${GREGORIAN_MONTHS[Number(ymd.slice(5, 7)) - 1]}${withYear ? ` ${n(Number(ymd.slice(0, 4)))}` : ''}`;
}

/** «شنبه ۲۷ آذر». */
export const dayTitle = (ymd: string, cal: CalendarSystem, withYear = false) => `${WEEKDAYS[weekday(ymd)]} ${dateText(ymd, cal, withYear)}`;

/** Heading of the period on screen. */
export function periodTitle(mode: CalendarMode, anchor: string, cal: CalendarSystem): string {
  const r = rangeFor(mode, anchor, cal);
  if (mode === 'month') return monthName(anchor, cal);
  if (mode === 'day') return dayTitle(anchor, cal, true);
  return `${dateText(r.from, cal, false)} تا ${dateText(r.to, cal, true)}`;
}

/** Day and time of an instant in a zone (Tehran by default). */
export const partsOf = (iso: string, tz = 'Asia/Tehran') => zonedParts(new Date(iso), tz);
export const timeText = (iso: string, tz = 'Asia/Tehran') => toPersianDigits(partsOf(iso, tz).hm);

/** «۱۰:۰۰ تا ۱۱:۳۰»، or with dates when the event spans days. */
export function spanText(startsAt: string, endsAt: string, cal: CalendarSystem, tz = 'Asia/Tehran'): string {
  const s = partsOf(startsAt, tz);
  const e = partsOf(endsAt, tz);
  if (s.ymd === e.ymd) return `${dayTitle(s.ymd, cal, true)}، ${toPersianDigits(s.hm)} تا ${toPersianDigits(e.hm)}`;
  return `${dateText(s.ymd, cal)}، ${toPersianDigits(s.hm)} تا ${dateText(e.ymd, cal)}، ${toPersianDigits(e.hm)}`;
}

/** Days an event touches, in Tehran, clipped to [from, to]. */
export function eventDays(startsAt: string, endsAt: string, from: string, to: string): string[] {
  const s = partsOf(startsAt).ymd;
  // An event ending exactly at midnight does not touch the next day.
  const endParts = partsOf(endsAt);
  const e = endParts.hm === '00:00' && endParts.ymd > s ? addDays(endParts.ymd, -1) : endParts.ymd;
  const out: string[] = [];
  for (let d = s < from ? from : s; d <= e && d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

export const isYmd = (v: string | undefined | null): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(utc(v));

/** The user's calendar preference (calendar spec §3): Jalali unless they chose Gregorian. */
export const calendarOf = (me: { preferences?: { calendar?: string } }): CalendarSystem => (me.preferences?.calendar === 'gregorian' ? 'gregorian' : 'jalali');
