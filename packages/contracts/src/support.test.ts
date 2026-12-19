import { describe, expect, it } from 'vitest';
import { formatDuration, SUPPORT_HOURS_TEMPLATE, supportAvailability, supportHoursSchema, type SupportHours } from './support.js';

const hours: SupportHours = { ...SUPPORT_HOURS_TEMPLATE, holidays: [] };
// 2026-12-19 is a Saturday (۲۸ آذر ۱۴۰۵). Tehran = UTC+03:30.
const tehran = (ymd: string, hhmm: string) => new Date(`${ymd}T${hhmm}:00+03:30`);

describe('supportAvailability', () => {
  it('is open inside the day and says when it closes', () => {
    const a = supportAvailability(hours, tehran('2026-12-19', '10:00'));
    expect(a.open).toBe(true);
    expect(a.closesAt).toBe(tehran('2026-12-19', '16:00').toISOString());
  });
  it('before opening points at today, after closing at the next working day', () => {
    expect(supportAvailability(hours, tehran('2026-12-19', '07:30')).nextOpenAt).toBe(tehran('2026-12-19', '08:00').toISOString());
    // Wednesday evening → Thursday and Friday are closed → Saturday 08:00.
    expect(supportAvailability(hours, tehran('2026-12-23', '18:00')).nextOpenAt).toBe(tehran('2026-12-26', '08:00').toISOString());
  });
  it('skips holidays', () => {
    const h = { ...hours, holidays: [{ date: '2026-12-26', label: 'تعطیل' }] };
    expect(supportAvailability(h, tehran('2026-12-23', '18:00')).nextOpenAt).toBe(tehran('2026-12-27', '08:00').toISOString());
  });
  it('has no next opening when every day is closed', () => {
    const closed = { ...hours, days: Object.fromEntries(Object.entries(hours.days).map(([k, d]) => [k, { ...d, open: false }])) as SupportHours['days'] };
    expect(supportAvailability(closed, new Date())).toMatchObject({ open: false, nextOpenAt: null });
  });
});

describe('supportHoursSchema', () => {
  it('rejects an open day that ends before it starts', () => {
    const r = supportHoursSchema.safeParse({ ...hours, days: { ...hours.days, sat: { open: true, from: '16:00', to: '08:00' } }, version: 0 });
    expect(r.success).toBe(false);
  });
});

describe('formatDuration', () => {
  it('reads as minutes, hours or days', () => {
    expect(formatDuration(null)).toBe('—');
    expect(formatDuration(15)).toBe('۱۵ دقیقه');
    expect(formatDuration(200)).toBe('۳ ساعت و ۲۰ دقیقه');
    expect(formatDuration(52 * 60)).toBe('۲ روز و ۴ ساعت');
  });
});
