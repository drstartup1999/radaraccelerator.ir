import { describe, expect, it } from 'vitest';
import { normalizeMobile, verifyOtpSchema } from './auth.js';

describe('normalizeMobile', () => {
  it.each([
    ['09123456789', '09123456789'],
    ['۰۹۱۲۳۴۵۶۷۸۹', '09123456789'],
    ['+989123456789', '09123456789'],
    ['00989123456789', '09123456789'],
    ['9123456789', '09123456789'],
    ['0912 345 6789', '09123456789'],
  ])('%s → %s', (input, out) => expect(normalizeMobile(input)).toBe(out));

  it.each(['', '0812345678', '0912345678', 'abc', '091234567890'])('rejects %s', (input) =>
    expect(normalizeMobile(input)).toBeNull(),
  );
});

describe('verifyOtpSchema', () => {
  it('accepts Persian digits', () => {
    expect(verifyOtpSchema.parse({ mobile: '09120000000', code: '۱۲۳۴۵' }).code).toBe('12345');
  });
  it('rejects wrong length', () => {
    expect(verifyOtpSchema.safeParse({ mobile: '09120000000', code: '123' }).success).toBe(false);
  });
});
