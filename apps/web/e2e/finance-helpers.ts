import { expect, type Browser, type Page } from '@playwright/test';
import { ORIGIN, register } from './company-helpers';
import { staff } from './admission-helpers';
import { ACCOUNTS } from './helpers';

/** Shared setup for the finance specs (7.1a, 7.1b). */
export const COURSES = [
  { title: '[آزمایشی] مذاکره با خریدار خارجی', status: 'published' },
  { title: '[آزمایشی] بازاریابی دیجیتال بین‌المللی', status: 'published' },
  { title: '[آزمایشی] اسناد و تشریفات گمرکی', status: 'draft' },
];

/** Courses to price (created once through the admin learning API). */
export async function courses(admin: Page): Promise<Record<string, string>> {
  const view = await (await admin.request.get('/api/admin/finance/pricing', { headers: ORIGIN })).json();
  const out: Record<string, string> = {};
  for (const c of view.courses as { courseId: string; courseTitle: string }[]) out[c.courseTitle] = c.courseId;
  for (const c of COURSES) {
    if (out[c.title]) continue;
    const res = await admin.request.post('/api/admin/learning/courses', { data: { title: c.title, summary: '[آزمایشی] خلاصه‌ی دوره.', objectives: [], status: c.status, programIds: [], version: null }, headers: ORIGIN });
    expect(res.status()).toBe(201);
    out[c.title] = (await res.json()).id;
  }
  return out;
}

export const COURSE = '[آزمایشی] مذاکره با خریدار خارجی';
export const SECOND = '[آزمایشی] بازاریابی دیجیتال بین‌المللی';

/** Prices on sale, 10% VAT after discount, the test gateway on, and the WELCOME-50 code (200,000 Toman off COURSE for registered companies). */
export async function setup(browser: Browser): Promise<Record<string, string>> {
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  const ids = await courses(admin);
  const fin = await staff(browser, ACCOUNTS.financeAdmin);
  const put = async (url: string, data: object) => {
    const res = await fin.request.put(`/api${url}`, { data, headers: ORIGIN });
    expect(res.status(), `${url}: ${await res.text()}`).toBe(200);
    return res.json();
  };
  const pricing = await (await fin.request.get('/api/admin/finance/pricing', { headers: ORIGIN })).json();
  const row = (id: string) => pricing.courses.find((c: { courseId: string }) => c.courseId === id);
  for (const [t, p] of [[COURSE, '1850000'], [SECOND, '2400000']] as const) {
    const r = row(ids[t]!);
    if (r.status !== 'on_sale' || r.priceIrr !== Number(p) * 10) await put(`/admin/finance/pricing/${ids[t]}`, { priceToman: p, status: 'on_sale', version: r.version });
  }
  const settings = await (await fin.request.get('/api/admin/finance/settings', { headers: ORIGIN })).json();
  await put('/admin/finance/settings/charges', { charges: [{ label: 'مالیات بر ارزش افزوده', percent: '10', base: 'after_discount', enabled: true }], version: settings.charges.version });
  if (!settings.gateway.enabled) await put('/admin/finance/settings/gateway', { enabled: true, provider: 'test', merchantId: '', version: settings.gateway.version });
  const list = await (await fin.request.get('/api/admin/finance/discounts', { headers: ORIGIN })).json();
  if (!list.codes.some((c: { code: string }) => c.code === 'WELCOME-50')) {
    const res = await fin.request.post('/api/admin/finance/discounts', {
      data: { code: 'WELCOME-50', description: '', kind: 'fixed', percent: '', amountToman: '200000', maxDiscountToman: '', validFrom: '', validTo: '', maxUses: '100', oncePerCompany: true, audience: 'registered', companyId: '', offeringIds: [ids[COURSE]], active: true },
      headers: ORIGIN,
    });
    expect(res.status(), await res.text()).toBe(201);
  }
  await admin.context().close();
  await fin.context().close();
  return ids;
}

export async function buyer(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext({ locale: 'fa-IR', timezoneId: 'Asia/Tehran' })).newPage();
  await register(page, name);
  return page;
}

/** Applies WELCOME-50 on the buy page and places the order; returns the order id. */
export async function order(page: Page, courseId: string): Promise<string> {
  await page.goto('/workspace/company/finance');
  await page.getByRole('listitem').filter({ hasText: COURSE }).getByRole('link', { name: 'خرید دوره' }).click();
  await page.waitForURL(`**/finance/courses/${courseId}`);
  await page.locator('#buy-code').fill('welcome-50');
  await page.getByRole('button', { name: 'اعمال' }).click();
  await expect(page.getByText('اعمال شد.')).toBeVisible();
  // 1,850,000 − 200,000 = 1,650,000; VAT 10% = 165,000; total 1,815,000 Toman.
  await expect(page.getByText('۱٬۸۱۵٬۰۰۰ تومان')).toBeVisible();
  await page.getByRole('button', { name: 'ثبت سفارش و صدور پیش‌فاکتور' }).click();
  await page.waitForURL(/\/finance\/orders\/[0-9a-f-]{36}$/);
  return page.url().split('/').pop()!;
}

