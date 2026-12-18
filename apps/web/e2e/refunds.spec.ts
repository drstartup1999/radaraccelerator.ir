import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN } from './company-helpers';
import { staff } from './admission-helpers';
import { buyer, COURSE, order, SECOND, setup } from './finance-helpers';

/** Checkpoint 7.1c: finance's orders, transactions and refunds (P-58) → docs/reviews/7.1c/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/7.1c');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

/** Starts one payment attempt and settles it at the test bank (the server then verifies it on the callback). */
async function pay(page: Page, orderId: string, outcome: 'paid' | 'cancelled' = 'paid', callback = true) {
  const res = await page.request.post(`/api/workspace/company/finance/orders/${orderId}/pay`, { data: { idempotencyKey: `e2e-${Date.now()}-${Math.random()}` }, headers: ORIGIN });
  expect(res.status(), await res.text()).toBe(200);
  const authority = (await res.json()).redirectUrl.split('/').pop();
  expect((await page.request.post(`/api/payments/test-gateway/${authority}`, { data: { outcome }, headers: ORIGIN })).status()).toBe(200);
  if (callback) await page.request.get(`/api/payments/callback/test?authority=${authority}`, { maxRedirects: 0 });
  return authority as string;
}

test.describe('refunds', () => {
  test('finance finds a paid order, refunds part of it and then the rest; the company loses the course', async ({ browser }) => {
    test.setTimeout(240_000);
    const ids = await setup(browser);
    const name = `[آزمایشی] شرکت تازه برای استرداد ${Date.now().toString(36)}`;
    const company = await buyer(browser, name);
    const id = await order(company, ids[COURSE]!);
    await pay(company, id);

    const fin = await staff(browser, ACCOUNTS.financeAdmin);
    await fin.goto('/admin/finance/orders');
    await fin.getByRole('searchbox', { name: 'جست‌وجوی سفارش' }).fill(name);
    await expect(fin.getByRole('link', { name: COURSE })).toHaveCount(1);
    await fin.getByRole('link', { name: COURSE }).click();
    await fin.waitForURL(`**/admin/finance/orders/${id}`);

    await fin.getByRole('button', { name: /^استرداد پرداخت/ }).click();
    const dialog = fin.getByRole('dialog', { name: 'استرداد وجه' });
    await dialog.getByText('بخشی از مبلغ').click();
    await dialog.getByLabel('مبلغ استرداد (تومان)').fill('300000');
    await expect(dialog.getByLabel('مبلغ استرداد (تومان)')).toHaveValue('۳۰۰٬۰۰۰');
    await dialog.getByLabel('دلیل استرداد').fill('[آزمایشی] شرکت فقط بخش اول دوره را لازم داشت');
    await dialog.getByRole('button', { name: /^استرداد/ }).click();
    await expect(dialog).toBeHidden();
    await expect(fin.getByText('بخشی مسترد شد').first()).toBeVisible();
    await expect(fin.getByText('[آزمایشی] شرکت فقط بخش اول دوره را لازم داشت')).toBeVisible();

    await fin.getByRole('button', { name: /^استرداد پرداخت/ }).click();
    await dialog.getByLabel('دلیل استرداد').fill('[آزمایشی] انصراف کامل');
    await dialog.getByRole('button', { name: /^استرداد/ }).click();
    await expect(dialog).toBeHidden();
    await expect(fin.getByText('دسترسی به دوره برداشته شد')).toBeVisible();
    await expect(fin.getByRole('button', { name: /^استرداد پرداخت/ })).toHaveCount(0);

    // The company sees both refunds (no reasons) and can buy the course again.
    await company.goto(`/workspace/company/finance/orders/${id}`);
    await expect(company.getByRole('heading', { name: 'استردادها' })).toBeVisible();
    await expect(company.getByText('انصراف کامل')).toHaveCount(0);
    await company.goto('/workspace/company/finance');
    await expect(company.getByRole('listitem').filter({ hasText: COURSE }).getByRole('link', { name: 'خرید دوره' })).toBeVisible();

    // Transactions list filters; a coach has no finance at all.
    await fin.goto('/admin/finance/payments?status=refunded');
    await expect(fin.getByText(name).first()).toBeVisible();
    const coach = await staff(browser, ACCOUNTS.coach);
    expect((await coach.request.get('/api/admin/finance/orders', { headers: ORIGIN })).status()).toBe(403);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  const ids = await setup(browser);
  // A: paid twice (one duplicate). B: partly refunded. C: awaiting payment. D: payment result unknown.
  const a = await buyer(browser, '[آزمایشی] شرکت صادراتی آفتاب');
  const ida = await order(a, ids[COURSE]!);
  const first = await pay(a, ida, 'paid', false);
  await pay(a, ida);
  await a.request.get(`/api/payments/callback/test?authority=${first}`, { maxRedirects: 0 });
  const b = await buyer(browser, '[آزمایشی] زعفران سپید اصفهان');
  const idb = await order(b, ids[COURSE]!);
  await pay(b, idb, 'cancelled');
  await pay(b, idb);
  const c = await buyer(browser, '[آزمایشی] فرش دستباف نقش جهان');
  await order(c, ids[COURSE]!);
  const d = await buyer(browser, '[آزمایشی] صنایع غذایی زاینده‌رود');
  await d.goto(`/workspace/company/finance`);
  await d.getByRole('listitem').filter({ hasText: SECOND }).getByRole('link', { name: 'خرید دوره' }).click();
  await d.getByRole('button', { name: 'ثبت سفارش و صدور پیش‌فاکتور' }).click();
  await d.waitForURL(/\/finance\/orders\/[0-9a-f-]{36}$/);
  const idd = d.url().split('/').pop()!;
  const res = await d.request.post(`/api/workspace/company/finance/orders/${idd}/pay`, { data: { idempotencyKey: `e2e-unknown-${Date.now()}` }, headers: ORIGIN });
  await d.request.get(`/api/payments/callback/test?authority=${(await res.json()).redirectUrl.split('/').pop()}`, { maxRedirects: 0 });

  const fin = await staff(browser, ACCOUNTS.financeAdmin);
  const ob = await (await fin.request.get(`/api/admin/finance/orders/${idb}`, { headers: ORIGIN })).json();
  const main = ob.payments.find((p: { status: string }) => p.status === 'succeeded');
  const r = await fin.request.post(`/api/admin/finance/orders/${idb}/payments/${main.id}/refund`, { data: { full: false, amountToman: '500000', reason: '[آزمایشی] دو نفر از تیم در دوره شرکت نکردند', idempotencyKey: `e2e-rf-${Date.now()}`, version: ob.version }, headers: ORIGIN });
  expect(r.status(), await r.text()).toBe(200);
  const companyId = ob.companyId as string;

  const shoot = async (page: Page, name: string, url: string, all: boolean) => {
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
  await shoot(fin, 'finance-orders', '/admin/finance/orders', true);
  await shoot(fin, 'finance-order-duplicate', `/admin/finance/orders/${ida}`, true);
  await shoot(fin, 'finance-order-refunded', `/admin/finance/orders/${idb}`, true);
  await shoot(fin, 'finance-payments', '/admin/finance/payments', true);
  await shoot(fin, 'finance-payments-duplicate', '/admin/finance/payments?status=duplicate', false);
  await shoot(fin, 'finance-company-history', `/admin/finance/orders?company=${companyId}`, false);
  await shoot(fin, 'finance-orders-empty-search', '/admin/finance/orders?q=NOTHING-HERE', false);
  await shoot(fin, 'finance-overview', '/admin/finance', false);
  await shoot(b, 'company-order-refunded', `/workspace/company/finance/orders/${idb}`, false);

  await fin.goto(`/admin/finance/orders/${ida}`);
  await fin.getByRole('button', { name: /^استرداد پرداخت/ }).first().click();
  const dialog = fin.getByRole('dialog', { name: 'استرداد وجه' });
  await dialog.getByText('بخشی از مبلغ').click();
  await dialog.getByLabel('دلیل استرداد').fill('[آزمایشی] پرداخت دوم برای همان سفارش');
  await fin.waitForTimeout(300);
  await fin.screenshot({ path: `${OUT}/finance-refund-dialog--desktop-light.jpg`, type: 'jpeg', quality: 80 });
  await fin.setViewportSize({ width: 390, height: 844 });
  await fin.waitForTimeout(300);
  await fin.screenshot({ path: `${OUT}/finance-refund-dialog--mobile-light.jpg`, type: 'jpeg', quality: 80 });
});
