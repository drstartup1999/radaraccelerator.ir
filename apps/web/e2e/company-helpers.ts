import { expect, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { TEST_CODE } from './helpers';

/** Shared by the company workspace specs: fresh level-1 companies with a filled profile. */
export const ORIGIN = { origin: 'http://localhost:3000' };
export const API = process.env.API_URL ?? 'http://localhost:4000';
export const OPEN_PROGRAM = '[آزمایشی] دوره‌ی بعدی شتاب‌دهی صادرات';
export const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'.padEnd(48_000, ' '));
export const mobile = () => `09${String(Date.now()).slice(-6)}${Math.floor(Math.random() * 900 + 100)}`;

export async function call<T>(req: APIRequestContext, method: 'get' | 'post' | 'put', url: string, data?: unknown): Promise<T> {
  const res = await req[method](`/api${url}`, { data, headers: ORIGIN });
  expect(res.status(), `${method} ${url}: ${await res.text()}`).toBeLessThan(300);
  return (await res.json()) as T;
}

/** A brand-new level-1 company, signed in (cleaned up by the "[آزمایشی] شرکت تازه" rule before screenshots). */
export async function register(page: Page, companyName = '[آزمایشی] شرکت تازه برای درخواست') {
  const m = mobile();
  const req = page.context().request;
  expect((await req.post(`${API}/auth/otp/request`, { data: { mobile: m, purpose: 'register' } })).status()).toBe(200);
  const res = await req.post(`${API}/auth/register`, { data: { mobile: m, code: TEST_CODE, fullName: 'سارا [آزمایشی] محمدی', companyName } });
  expect(res.status()).toBe(200);
  const cookie = res.headers()['set-cookie']?.match(/radar_session=([^;]+)/)?.[1];
  await page.context().addCookies([{ name: 'radar_session', value: cookie!, domain: 'localhost', path: '/', httpOnly: true, sameSite: 'Lax' }]);
}

/** Completes the profile through the API with placeholder content. */
export async function fillProfile(req: APIRequestContext) {
  const v = await call<{ profile: Record<string, unknown>; updatedAt: string }>(req, 'get', '/workspace/company/profile');
  const team = await call<{ members: { userId: string }[] }>(req, 'get', '/workspace/company/team');
  await call(req, 'put', '/workspace/company/profile', {
    profile: {
      name: v.profile.name,
      legalKind: 'team',
      nationalId: '',
      registrationNo: '',
      foundedYear: '۱۳۹۸',
      city: 'اصفهان',
      sector: '[آزمایشی] صنایع غذایی',
      products: '[آزمایشی] محصول نمونه؛ اطلاعات واقعی شرکت نیست.',
      businessModel: '[آزمایشی] تولید و فروش عمده.',
      domesticMarket: '[آزمایشی] استان‌های مرکزی.',
      exportStatus: 'indirect',
      exportCountries: ['عراق'],
      exportNote: '',
      phone: '03132123456',
      email: '',
      website: '',
      address: '[آزمایشی] اصفهان، نشانی نمونه',
      representativeId: team.members[0]!.userId,
    },
    expectedUpdatedAt: v.updatedAt,
  });
}


export async function startDraft(page: Page) {
  await page.goto('/workspace/company/application');
  await page.waitForLoadState('networkidle');
  await page.getByRole('listitem').filter({ hasText: OPEN_PROGRAM }).getByRole('button', { name: 'شروع درخواست' }).click();
  await expect(page.getByRole('navigation', { name: 'بخش‌های فرم درخواست' })).toBeVisible();
  await page.waitForLoadState('networkidle');
}

export const saved = (page: Page) => expect(page.getByRole('status').filter({ hasText: /^ذخیره شد/ })).toBeVisible({ timeout: 10_000 });

/** Answers every required question of the test form, section by section. */
export async function answerAll(page: Page) {
  await page.locator('#app-whyjoin').fill('[آزمایشی] می‌خواهیم صادرات را از بازار همسایه شروع کنیم.');
  await page.getByRole('radio', { name: '[آزمایشی] اولین صادرات' }).check();
  await page.getByRole('button', { name: /^بعدی:/ }).click();
  await page.getByRole('group', { name: /کارت بازرگانی/ }).getByRole('radio', { name: 'بله' }).check();
  await page.locator('#app-staff').fill('۱۲');
  await page.getByRole('checkbox', { name: '[آزمایشی] کشورهای همسایه' }).check();
  await page.locator('#app-catalog').setInputFiles({ name: '[آزمایشی] کاتالوگ محصول.pdf', mimeType: 'application/pdf', buffer: PDF });
  await expect(page.getByRole('link', { name: '[آزمایشی] کاتالوگ محصول.pdf' })).toBeVisible();
  await page.getByRole('button', { name: /^بعدی:/ }).click();
  await page.locator('#app-owner').fill('[آزمایشی] سارا محمدی');
  await page.getByRole('group', { name: /جلسات هفتگی/ }).getByRole('radio', { name: 'بله' }).check();
}


/** A fresh company that has submitted its application with a file, plus a general document. */
export async function submittedCompany(browser: Browser, name: string, keep = false): Promise<Page | null> {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await register(page, name);
  await fillProfile(ctx.request);
  const doc = await ctx.request.post(`/api/workspace/company/documents?name=${encodeURIComponent('[آزمایشی] کارت بازرگانی.pdf')}`, { data: PDF, headers: { ...ORIGIN, 'content-type': 'application/octet-stream' } });
  expect(doc.status()).toBe(201);
  await startDraft(page);
  await answerAll(page);
  await saved(page);
  await page.getByRole('button', { name: 'بازبینی و ارسال' }).last().click();
  await page.getByRole('button', { name: 'ارسال درخواست' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'ارسال درخواست' }).click();
  await expect(page.getByRole('heading', { name: 'درخواست شما ارسال شد' })).toBeVisible();
  if (keep) return page;
  await ctx.close();
  return null;
}

