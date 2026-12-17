import { describe, expect, it } from 'vitest';
import { isJalaliLeapYear, jalaliMonthLength, jalaliToYmd, tehranDayEnd, tehranDayStart, tehranYmd, ymdToJalali } from './jalali.js';

const intlParts = (d: Date) => {
  const parts = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  return { jy: get('year'), jm: get('month'), jd: get('day') };
};

describe('jalali calendar', () => {
  it('matches Intl for every day from 1395 to 1425', () => {
    const start = Date.UTC(2016, 2, 20);
    const end = Date.UTC(2047, 2, 21);
    for (let t = start; t < end; t += 86_400_000) {
      const d = new Date(t);
      const ymd = d.toISOString().slice(0, 10);
      const j = ymdToJalali(ymd);
      expect(j, ymd).toEqual(intlParts(d));
      expect(jalaliToYmd(j)).toBe(ymd);
    }
  });

  it('knows known dates and leap years', () => {
    expect(jalaliToYmd({ jy: 1405, jm: 1, jd: 1 })).toBe('2026-03-21');
    expect(ymdToJalali('2026-12-17')).toEqual({ jy: 1405, jm: 9, jd: 26 });
    expect(isJalaliLeapYear(1403)).toBe(true);
    expect(jalaliMonthLength(1403, 12)).toBe(30);
    expect(jalaliMonthLength(1404, 12)).toBe(29);
    expect(jalaliMonthLength(1405, 7)).toBe(30);
  });

  it('maps Tehran days to instants', () => {
    expect(tehranDayStart('2026-12-17').toISOString()).toBe('2026-12-16T20:30:00.000Z');
    expect(tehranDayEnd('2026-12-17').toISOString()).toBe('2026-12-17T20:29:59.999Z');
    expect(tehranYmd(new Date('2026-12-16T20:30:00Z'))).toBe('2026-12-17');
    expect(tehranYmd(new Date('2026-12-16T20:29:00Z'))).toBe('2026-12-16');
  });
});
