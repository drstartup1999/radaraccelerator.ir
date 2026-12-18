import { describe, expect, it } from 'vitest';
import { discountCodeSchema, discountState, priceBreakdown } from './finance.js';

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
