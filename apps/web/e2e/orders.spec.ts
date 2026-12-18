import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN, register } from './company-helpers';
import { staff } from './admission-helpers';
import { courses } from './finance-helpers';

/** Checkpoint 7.1b: a company orders a course, pays through the test gateway and gets an invoice (P-57) → docs/reviews/7.1b/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/7.1b');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];
const COURSE = '[آزمایشی] مذاکره با خریدار خارجی';
const SECOND = '[آزمایشی] بازاریابی دیجیتال بین‌المللی';

/** Prices on sale, 10% VAT after discount, the test gateway on, and the WELCOME-50 code (200,000 Toman off COURSE for registered companies). */
async function setup(browser: Browser): Promise<Record<string, string>> {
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

async function buyer(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext({ locale: 'fa-IR', timezoneId: 'Asia/Tehran' })).newPage();
  await register(page, name);
  return page;
}

/** Applies WELCOME-50 on the buy page and places the order; returns the order id. */
async function order(page: Page, courseId: string): Promise<string> {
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

test.describe('orders', () => {
  test('a registered company orders a course with a code, pays through the test gateway and gets the invoice and the course', async ({ browser }) => {
    test.setTimeout(240_000);
    const ids = await setup(browser);
    const page = await buyer(browser, '[آزمایشی] شرکت تازه برای خرید');
    const id = await order(page, ids[COURSE]!);
    await expect(page.getByText('در انتظار پرداخت').first()).toBeVisible();
    await expect(page.getByRole('link', { name: /پیش‌فاکتور/ })).toBeVisible();

    // The gateway says "cancelled": nothing is paid and the company can try again.
    await page.getByRole('button', { name: /پرداخت آنلاین/ }).click();
    await page.waitForURL(/\/pay\/test\/T[0-9a-f]{24}$/);
    await page.getByRole('button', { name: 'انصراف از پرداخت' }).click();
    await page.waitForURL(`**/finance/orders/${id}?payment=*`);
    await expect(page.getByText('پرداخت انجام نشد')).toBeVisible();

    await page.getByRole('button', { name: /پرداخت دوباره/ }).click();
    await page.waitForURL(/\/pay\/test\//);
    await expect(page.getByText('۱٬۸۱۵٬۰۰۰ تومان')).toBeVisible();
    await page.getByRole('button', { name: 'پرداخت موفق (آزمایشی)' }).click();
    await page.waitForURL(`**/finance/orders/${id}?payment=*`);
    await expect(page.getByText('پرداخت موفق بود')).toBeVisible();
    await expect(page.getByText('پرداخت‌شده').first()).toBeVisible();

    await page.getByRole('link', { name: /فاکتور فروش/ }).click();
    await expect(page.getByRole('heading', { name: 'فاکتور فروش' })).toBeVisible();
    await expect(page.getByText('[آزمایشی] شرکت تازه برای خرید')).toBeVisible();
    await expect(page.getByText('جمع پرداخت‌شده')).toBeVisible();

    // The course is now open to the company, in the learning center and the shop.
    await page.goto('/workspace/program');
    await expect(page.getByRole('heading', { name: 'دوره‌های خریداری‌شده' })).toBeVisible();
    await page.goto('/workspace/company/finance');
    await expect(page.getByRole('listitem').filter({ hasText: COURSE }).getByText('خریداری شد')).toBeVisible();
    await page.goto(`/workspace/company/finance/courses/${ids[COURSE]}`);
    await expect(page.getByText('شرکت شما این دوره را قبلاً خریده است.')).toBeVisible();

    // Another company cannot see this order; staff have no company finance area.
    const other = await buyer(browser, '[آزمایشی] شرکت تازه بی‌ربط');
    expect((await other.request.get(`/api/workspace/company/finance/orders/${id}`, { headers: ORIGIN })).status()).toBe(404);
    const coach = await staff(browser, ACCOUNTS.coach);
    expect((await coach.request.get('/api/workspace/company/finance', { headers: ORIGIN })).status()).toBe(403);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  const ids = await setup(browser);
  const page = await buyer(browser, '[آزمایشی] شرکت صادراتی آفتاب');
  const shoot = async (name: string, url: string, all: boolean) => {
    for (const theme of ['light', 'dark'] as const) {
      await page.context().addCookies([{ name: 'radar_theme', value: theme, url: 'http://localhost:3000' }]);
      await page.request.patch('/api/me/preferences', { data: { theme, calendar: 'jalali' }, headers: ORIGIN });
      for (const vp of VIEWPORTS) {
        if (!all && !(theme === 'light' && vp.name !== 'tablet')) continue;
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(url);
        await page.waitForLoadState('networkidle');
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(300);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${name} ${vp.name} has horizontal overflow`).toBeLessThanOrEqual(0);
        await page.screenshot({ path: `${OUT}/${name}--${vp.name}-${theme}.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
      }
    }
    await page.context().addCookies([{ name: 'radar_theme', value: 'light', url: 'http://localhost:3000' }]);
    await page.request.patch('/api/me/preferences', { data: { theme: 'light', calendar: 'jalali' }, headers: ORIGIN });
    await page.setViewportSize({ width: 1440, height: 900 });
  };
  await shoot('company-finance-new', '/workspace/company/finance', false);

  // Buy page with the code applied (client state, so shot directly).
  await page.goto(`/workspace/company/finance/courses/${ids[COURSE]}`);
  await page.locator('#buy-code').fill('WELCOME-50');
  await page.getByRole('button', { name: 'اعمال' }).click();
  await expect(page.getByText('اعمال شد.')).toBeVisible();
  await page.screenshot({ path: `${OUT}/company-buy-code--desktop-light.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${OUT}/company-buy-code--mobile-light.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
  await page.setViewportSize({ width: 1440, height: 900 });
  await shoot('company-buy', `/workspace/company/finance/courses/${ids[COURSE]}`, true);

  const id = await order(page, ids[COURSE]!);
  await shoot('company-order-awaiting', `/workspace/company/finance/orders/${id}`, true);
  await shoot('company-proforma', `/workspace/company/finance/orders/${id}/proforma`, true);

  await page.goto(`/workspace/company/finance/orders/${id}`);
  await page.getByRole('button', { name: /پرداخت آنلاین/ }).click();
  await page.waitForURL(/\/pay\/test\//);
  const bank = page.url();
  await shoot('test-gateway', bank, false);
  await page.goto(bank);
  await page.getByRole('button', { name: 'پرداخت موفق (آزمایشی)' }).click();
  await page.waitForURL(`**/finance/orders/${id}?payment=*`);
  await shoot('company-order-paid', page.url(), true);
  await shoot('company-invoice', `/workspace/company/finance/orders/${id}/invoice`, true);
  await shoot('company-finance', '/workspace/company/finance', true);
  await shoot('company-learning-purchased', '/workspace/program', false);

  // How the invoice prints.
  await page.goto(`/workspace/company/finance/orders/${id}/invoice`);
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await page.emulateMedia({ media: 'print' });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/company-invoice-print--desktop-light.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
});
