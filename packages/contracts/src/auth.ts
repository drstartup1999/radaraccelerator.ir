import { z } from 'zod';
import type { Role } from './access.js';
import type { WorkspaceKey } from './workspaces.js';

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** Converts Persian/Arabic digits to ASCII so users can type either. */
export function toAsciiDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (d) => {
    const p = PERSIAN_DIGITS.indexOf(d);
    return String(p >= 0 ? p : ARABIC_DIGITS.indexOf(d));
  });
}

/** Normalises Iranian mobile numbers to 09XXXXXXXXX. Returns null if invalid. */
export function normalizeMobile(input: string): string | null {
  let v = toAsciiDigits(input).replace(/[\s\-()]/g, '');
  if (v.startsWith('+98')) v = `0${v.slice(3)}`;
  else if (v.startsWith('0098')) v = `0${v.slice(4)}`;
  else if (v.startsWith('98') && v.length === 12) v = `0${v.slice(2)}`;
  else if (v.startsWith('9') && v.length === 10) v = `0${v}`;
  return /^09\d{9}$/.test(v) ? v : null;
}

export const OTP_LENGTH = 5;

export const mobileSchema = z
  .string()
  .transform((v, ctx) => {
    const m = normalizeMobile(v);
    if (!m) {
      ctx.addIssue({ code: 'custom', message: 'شماره‌ی موبایل معتبر نیست. نمونه: ۰۹۱۲۳۴۵۶۷۸۹' });
      return z.NEVER;
    }
    return m;
  });

export const requestOtpSchema = z.object({ mobile: mobileSchema });
export type RequestOtpInput = z.input<typeof requestOtpSchema>;

export const verifyOtpSchema = z.object({
  mobile: mobileSchema,
  code: z
    .string()
    .transform(toAsciiDigits)
    .pipe(z.string().regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), `کد ${OTP_LENGTH} رقمی است.`)),
});
export type VerifyOtpInput = z.input<typeof verifyOtpSchema>;

export interface RequestOtpResult {
  /** Seconds until a new code may be requested. */
  resendAfter: number;
  /** Seconds until this code expires. */
  expiresIn: number;
}

export const preferencesSchema = z.object({
  theme: z.enum(['light', 'dark', 'system']),
  density: z.enum(['comfortable', 'compact']),
  fontSize: z.enum(['normal', 'large']),
  sidebarCollapsed: z.boolean(),
  calendar: z.enum(['jalali', 'gregorian']),
});
export type Preferences = z.infer<typeof preferencesSchema>;
export const updatePreferencesSchema = preferencesSchema.partial();
export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'system',
  density: 'comfortable',
  fontSize: 'normal',
  sidebarCollapsed: false,
  calendar: 'jalali',
};

export interface Me {
  id: string;
  fullName: string;
  mobile: string;
  roles: Role[];
  /** Workspaces this user may enter, first is the default landing workspace. */
  workspaces: WorkspaceKey[];
  company: { id: string; name: string } | null;
  preferences: Preferences;
}

export interface ApiError {
  statusCode: number;
  message: string;
  code?: string;
}
