import { describe, expect, it } from 'vitest';
import { addMemberSchema, companyProfileSchema, EMPTY_PROFILE, profileCompletion } from './company-workspace.js';

const input = (over: Record<string, unknown> = {}) => ({
  ...EMPTY_PROFILE,
  name: 'شرکت نمونه',
  nationalId: '',
  registrationNo: '',
  foundedYear: '',
  city: '',
  sector: '',
  products: '',
  businessModel: '',
  domesticMarket: '',
  exportNote: '',
  phone: '',
  email: '',
  website: '',
  address: '',
  ...over,
});

describe('company profile', () => {
  it('normalises digits and empties', () => {
    const p = companyProfileSchema.parse(input({ nationalId: '۱۴۰۰۰۱۲۳۴۵۶', foundedYear: '۱۳۹۸', phone: '۰۳۱ ۳۲۱۲-۳۴۵۶', city: '  اصفهان ' }));
    expect(p.nationalId).toBe('14000123456');
    expect(p.foundedYear).toBe('1398');
    expect(p.phone).toBe('03132123456');
    expect(p.city).toBe('اصفهان');
    expect(p.products).toBeNull();
  });

  it('rejects a national ID for an unregistered team and countries without exports', () => {
    expect(companyProfileSchema.safeParse(input({ legalKind: 'team', nationalId: '14000123456' })).success).toBe(false);
    expect(companyProfileSchema.safeParse(input({ exportStatus: 'none', exportCountries: ['عراق'] })).success).toBe(false);
    expect(companyProfileSchema.safeParse(input({ website: 'example.com' })).success).toBe(false);
  });

  it('counts completion per section; exporters also need countries, companies their national ID', () => {
    const empty = profileCompletion(companyProfileSchema.parse(input()));
    expect(empty.percent).toBeLessThan(20);
    const full = companyProfileSchema.parse(
      input({ legalKind: 'team', city: 'اصفهان', sector: 'غذا', products: 'x', businessModel: 'y', domesticMarket: 'z', exportStatus: 'direct', phone: '03132123456', address: 'نشانی', representativeId: '00000000-0000-4000-8000-000000000001' }),
    );
    const c = profileCompletion(full);
    expect(c.sections.find((s) => s.key === 'market')!.done).toBe(false);
    expect(profileCompletion({ ...full, exportCountries: ['عراق'] }).percent).toBe(100);
    expect(profileCompletion({ ...full, exportCountries: ['عراق'], legalKind: 'company' }).percent).toBeLessThan(100);
  });

  it('team members need a name and a valid mobile', () => {
    expect(addMemberSchema.parse({ fullName: ' علی   رضایی ', mobile: '۰۹۱۲۳۴۵۶۷۸۹', title: '' })).toEqual({ fullName: 'علی رضایی', mobile: '09123456789', title: null });
    expect(addMemberSchema.safeParse({ fullName: 'ع', mobile: '0912', title: '' }).success).toBe(false);
  });
});
