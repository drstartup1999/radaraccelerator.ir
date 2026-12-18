import { describe, expect, it } from 'vitest';
import { countReports, parseReportKey, reminderOffsets, reportActivitySchema, reportKey, reportOverdue, reportPeriods, reportRemindersSchema } from './reports.js';
import { ymdToJalali } from './jalali.js';

describe('reports (P-44)', () => {
  it('lays out recurring periods by Jalali month, clamped to the month length', () => {
    // 31 Shahrivar 1405 → 30 Mehr (Mehr has 30 days) → 30 Aban …
    const first = '2026-09-22';
    expect(ymdToJalali(first)).toMatchObject({ jm: 6, jd: 31 });
    const p = reportPeriods({ kind: 'recurring', firstDueOn: first, every: 'month', endOn: '2027-01-30' });
    expect(p.map((d) => ymdToJalali(d).jd)).toEqual([31, 30, 30, 30, 30]);
    expect(reportPeriods({ kind: 'recurring', firstDueOn: '2026-12-01', every: 'week', endOn: '2026-12-29' })).toHaveLength(5);
    expect(reportPeriods({ kind: 'once', dueOn: '2026-12-01' })).toEqual(['2026-12-01']);
  });

  it('works out reminder days and refuses impossible schedules', () => {
    const r = reportRemindersSchema.parse({ enabled: true, daysBefore: 3, repeat: true, intervalDays: 2, count: 3, notifyCoachOverdue: true, stopOn: '' });
    expect(reminderOffsets(r)).toEqual([3, 1, -1]);
    expect(r.stopOn).toBeNull();
    expect(reminderOffsets({ ...r, repeat: false })).toEqual([3]);
    expect(reminderOffsets({ ...r, enabled: false })).toEqual([]);
    const base = { title: 'گزارش ماهانه', formVersionId: '00000000-0000-4000-8000-000000000001', submitter: 'any', reminders: r };
    expect(reportActivitySchema.safeParse({ ...base, schedule: { kind: 'recurring', firstDueOn: '2026-12-01', every: 'month', endOn: '2026-11-01' } }).success).toBe(false);
    expect(reportActivitySchema.safeParse({ ...base, schedule: { kind: 'recurring', firstDueOn: '2026-01-01', every: 'week', endOn: '2028-12-01' } }).success).toBe(false);
    expect(reportActivitySchema.safeParse({ ...base, schedule: { kind: 'recurring', firstDueOn: '2026-12-01', every: 'month', endOn: '2027-06-01' } }).success).toBe(true);
  });

  it('keys, overdue and counts', () => {
    const k = reportKey('00000000-0000-4000-8000-000000000001', '2026-12-01');
    expect(parseReportKey(k)).toEqual({ activityId: '00000000-0000-4000-8000-000000000001', dueOn: '2026-12-01' });
    expect(parseReportKey('x~2026-12-01')).toBeNull();
    expect(reportOverdue('draft', '2026-12-01', '2026-12-02')).toBe(true);
    expect(reportOverdue('submitted', '2026-12-01', '2026-12-02')).toBe(false);
    expect(countReports([{ status: 'not_started', overdue: true }, { status: 'accepted', overdue: false }])).toMatchObject({ due: 1, accepted: 1, overdue: 1 });
  });
});
