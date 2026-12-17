import { describe, expect, it } from 'vitest';
import { createProgramSchema, programCapacitySchema, programScheduleSchema, priceKindOf } from './admin-programs.js';

const v = { expectedUpdatedAt: '2026-12-17T10:00:00.000Z' };

describe('program builder inputs', () => {
  it('normalises general info', () => {
    const r = createProgramSchema.parse({ title: '  شتاب‌دهی   صادرات ', slug: 'Export-2026', summary: '', description: 'a\n\n\n\nb', eligibility: [' شرکت تولیدی ', ''] });
    expect(r).toEqual({ title: 'شتاب‌دهی صادرات', slug: 'export-2026', summary: null, description: 'a\n\nb', eligibility: ['شرکت تولیدی'] });
    expect(createProgramSchema.safeParse({ title: 'برنامه', slug: 'bad slug', summary: '', description: '', eligibility: [] }).success).toBe(false);
  });

  it('checks date order and the application pair', () => {
    expect(programScheduleSchema.safeParse({ ...v, startsOn: '2027-02-01', endsOn: '2027-01-01', applyFrom: '', applyUntil: '' }).success).toBe(false);
    expect(programScheduleSchema.safeParse({ ...v, startsOn: null, endsOn: null, applyFrom: '2027-01-01', applyUntil: '' }).success).toBe(false);
    expect(programScheduleSchema.parse({ ...v, startsOn: '', endsOn: '', applyFrom: '2027-01-01', applyUntil: '2027-01-20' })).toMatchObject({ startsOn: null, applyUntil: '2027-01-20' });
  });

  it('reads Persian digits and needs an amount when paid', () => {
    expect(programCapacitySchema.parse({ ...v, capacity: '۲۰', priceKind: 'paid', priceToman: '۱۲٬۵۰۰٬۰۰۰' })).toMatchObject({ capacity: 20, priceToman: 12_500_000 });
    expect(programCapacitySchema.safeParse({ ...v, capacity: '', priceKind: 'paid', priceToman: '' }).success).toBe(false);
    expect(programCapacitySchema.safeParse({ ...v, capacity: '0', priceKind: 'free', priceToman: '' }).success).toBe(false);
    expect([priceKindOf(null), priceKindOf(0), priceKindOf(10)]).toEqual(['unset', 'free', 'paid']);
  });
});
