import { expect, type Page } from '@playwright/test';

export const TEST_CODE = '11111';

/** Test accounts from packages/db/src/seed.ts (also listed in docs/process/test-accounts.md). */
export const ACCOUNTS = {
  companyL1: '09000000001',
  companyL2: '09000000002',
  companyL3: '09000000003',
  companyGraduated: '09000000004',
  coach: '09000000011',
  mentor: '09000000012',
  evaluator: '09000000013',
  council: '09000000014',
  superAdmin: '09000000021',
  financeAdmin: '09000000022',
  supportAgent: '09000000024',
  userManager: '09000000023',
  coachMentor: '09000000031',
} as const;

const API = process.env.API_URL ?? 'http://localhost:4000';

/** Signs in through the API (fast path) and stores the session cookie in the browser context. */
export async function signIn(page: Page, mobile: string) {
  const ctx = page.context();
  const req = ctx.request;
  // The e2e API runs with OTP_RESEND_SECONDS=0 so accounts can sign in repeatedly.
  let res = await req.post(`${API}/auth/otp/request`, { data: { mobile } });
  expect(res.status()).toBe(200);
  res = await req.post(`${API}/auth/otp/verify`, { data: { mobile, code: TEST_CODE } });
  expect(res.status(), `sign-in for ${mobile}`).toBe(200);
  const cookie = res.headers()['set-cookie']?.match(/radar_session=([^;]+)/)?.[1];
  expect(cookie).toBeTruthy();
  const url = new URL(process.env.WEB_URL ?? 'http://localhost:3000');
  await ctx.addCookies([{ name: 'radar_session', value: cookie!, domain: url.hostname, path: '/', httpOnly: true, sameSite: 'Lax' }]);
}
