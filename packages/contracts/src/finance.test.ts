import { describe, expect, it } from 'vitest';
import { csvCell, discountCodeSchema, discountState, financeBucketLabel, financeBucketOf, financeBuckets, financeReportPreset, financeReportQuerySchema, priceBreakdown, toCsv, ymdSpan } from './finance.js';

describe('price breakdown (P-56)', () => {
  const vat = { label: 'مالیات', percentBp: 1000, base: 'after_discount' as const, enabled: true };
  it('applies a capped percent discount, then charges on the discounted or the base amount', () => {
    const d = { kind: 'percent' as const, percentBp: 1500, amountIrr: null, maxDiscountIrr: 200_000 };
    expect(priceBreakdown(2_000_000, d, [vat])).toEqual({ baseIrr: 2_000_000, discountIrr: 200_000, charges: [{ label: 'مالیات', percentBp: 1000, base: 'after_discount', amountIrr: 180_000 }], totalIrr: 1_980_000 });
    expect(priceBreakdown(2_000_000, d, [{ ...vat, base: 'base' }]).totalIrr).toBe(2_000_000);
  });
  it('never discounts below zero and skips disabled or zero charges', () => {
    const d = { kind: 'fixed' as const, percentBp: null, amountIrr: 9_000_000, maxDiscountIrr: null };
    expect(priceBreakdown(1_000_000, d, [{ ...vat, enabled: false }, { ...vat, percentBp: 0 }])).toEqual({ baseIrr: 1_000_000, discountIrr: 1_000_000, charges: [], totalIrr: 0 });
  });
});

describe('discount codes', () => {
  it('normalises the code and keeps only the value of its kind', () => {
    const r = discountCodeSchema.parse({ code: ' grad-۱۵ ', kind: 'fixed', percent: '10', amountToman: '۵۰٬۰۰۰', maxDiscountToman: '1000', oncePerCompany: true, audience: 'all', active: true });
    expect(r).toMatchObject({ code: 'GRAD-15', percent: null, amountToman: 50_000, maxDiscountToman: null, offeringIds: [] });
  });
  it('knows when a code can be used', () => {
    const c = { active: true, validFrom: '2026-01-01', validTo: '2026-12-31', maxUses: 2, used: 0 };
    expect(discountState(c, '2025-12-31')).toBe('scheduled');
    expect(discountState(c, '2026-06-01')).toBe('active');
    expect(discountState({ ...c, used: 2 }, '2026-06-01')).toBe('used_up');
    expect(discountState(c, '2027-01-01')).toBe('expired');
    expect(discountState({ ...c, active: false }, '2026-06-01')).toBe('inactive');
  });
});

describe('finance reports (7.1d, P-59)', () => {
  it('neutralises spreadsheet formulas and quotes what needs quoting', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('+98')).toBe(`"'+98"`);
    expect(csvCell('-1')).toBe(`"'-1"`);
    expect(csvCell(-1)).toBe('-1');
    expect(csvCell('شرکت، الف')).toBe('شرکت، الف');
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell(null)).toBe('');
    expect(toCsv(['الف', 'ب'], [[1, 'x']])).toBe('\uFEFFالف,ب\r\n1,x\r\n');
  });
  it('buckets by day up to a month and by Jalali month beyond', () => {
    expect(financeBuckets('2026-11-19', '2026-12-18')).toMatchObject({ bucket: 'day' });
    expect(financeBuckets('2026-11-19', '2026-12-18').keys).toHaveLength(30);
    const m = financeBuckets('2026-03-01', '2026-12-18');
    expect(m.bucket).toBe('month');
    expect(m.keys[0]).toBe('1404-12');
    expect(m.keys.at(-1)).toBe('1405-9');
    expect(financeBucketOf('2026-12-18', 'month')).toBe('1405-9');
    expect(financeBucketLabel('1405-9', 'month', true)).toBe('آذر ۰۵');
    expect(financeBucketLabel('2026-12-18', 'day', false)).toBe('۲۷ آذر');
  });
  it('presets end today; month and year start on Jalali boundaries', () => {
    expect(financeReportPreset('30d', '2026-12-18')).toEqual({ from: '2026-11-19', to: '2026-12-18' });
    expect(financeReportPreset('month', '2026-12-18')).toEqual({ from: '2026-11-22', to: '2026-12-18' });
    expect(financeReportPreset('year', '2026-12-18')).toEqual({ from: '2026-03-21', to: '2026-12-18' });
    expect(financeReportQuerySchema.safeParse({ from: '2026-12-18', to: '2026-12-01' }).success).toBe(false);
    expect(financeReportQuerySchema.safeParse({ from: '2024-01-01', to: '2026-12-18' }).success).toBe(false);
    expect(ymdSpan('2026-12-01', '2026-12-18')).toBe(18);
  });
});
