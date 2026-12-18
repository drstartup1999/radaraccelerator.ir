import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN } from './company-helpers';
import { staff } from './admission-helpers';
import { buyer, COURSE, SECOND, setup } from './finance-helpers';

/** Checkpoint 7.1d: finance reports and CSV exports (P-59) → docs/reviews/7.1d/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/7.1d');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

/** Orders a course through the API and pays it at the test bank; returns the order id. */
async function buy(page: Page, courseId: string, code = ''): Promise<string> {
  const o = await page.request.post('/api/workspace/company/finance/orders', { data: { courseId, code }, headers: ORIGIN });
  expect(o.status(), await o.text()).toBe(201);
  const id = (await o.json()).id as string;
  const res = await page.request.post(`/api/workspace/company/finance/orders/${id}/pay`, { data: { idempotencyKey: `e2e-${Date.now()}-${Math.random()}` }, headers: ORIGIN });
  const authority = (await res.json()).redirectUrl.split('/').pop();
  await page.request.post(`/api/payments/test-gateway/${authority}`, { data: { outcome: 'paid' }, headers: ORIGIN });
  await page.request.get(`/api/payments/callback/test?authority=${authority}`, { maxRedirects: 0 });
  return id;
}

test.describe('finance reports', () => {
  test('finance reads the report, narrows it to a course and a custom range, and downloads CSV files', async ({ browser }) => {
    test.setTimeout(240_000);
    const ids = await setup(browser);
    const name = `[آزمایشی] شرکت گزارش ${Date.now().toString(36)}`;
    const company = await buyer(browser, name);
    await buy(company, ids[SECOND]!);

    const fin = await staff(browser, ACCOUNTS.financeAdmin);
    await fin.goto('/admin/finance');
    await fin.getByRole('link', { name: /گزارش‌های مالی/ }).click();
    await fin.waitForURL('**/admin/finance/reports');
    await expect(fin.getByRole('heading', { name: 'گزارش‌های مالی', level: 1 })).toBeVisible();
    await expect(fin.getByRole('button', { name: '۳۰ روز اخیر' })).toHaveAttribute('aria-pressed', 'true');
    await expect(fin.getByRole('table', { name: 'درآمد بر اساس دوره' }).getByText(SECOND)).toBeVisible();

    // Course filter and presets live in the URL.
    await fin.getByRole('combobox', { name: 'دوره' }).selectOption({ label: SECOND });
    await fin.waitForURL(/course=/);
    await expect(fin.getByText(`دوره‌ی «${SECOND}»`)).toBeVisible();
    await fin.getByRole('button', { name: 'امسال' }).click();
    await fin.waitForURL(/from=.*to=/);
    await expect(fin.getByRole('button', { name: 'امسال' })).toHaveAttribute('aria-pressed', 'true');
    await fin.getByRole('button', { name: 'بازه‌ی دلخواه' }).click();
    await expect(fin.getByRole('button', { name: 'نمایش گزارش' })).toBeVisible();

    // The CSV opens in Excel: BOM + Persian header; the file name carries the range.
    const download = fin.waitForEvent('download');
    await fin.getByRole('link', { name: 'دریافت فایل سفارش‌ها' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^radar-orders-\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}\.csv$/);
    const text = await (await fin.request.get(`/api/admin/finance/reports/export?kind=orders&course=${ids[SECOND]}`, { headers: ORIGIN })).text();
    expect(text.charCodeAt(0)).toBe(0xfeff);
    expect(text).toContain(name);

    // A company's own report from its order history; a coach has no finance.
    await fin.goto('/admin/finance/orders');
    await fin.getByRole('searchbox', { name: 'جست‌وجوی سفارش' }).fill(name);
    await expect(fin.getByText(name).first()).toBeVisible();
    const coach = await staff(browser, ACCOUNTS.coach);
    expect((await coach.request.get('/api/admin/finance/reports', { headers: ORIGIN })).status()).toBe(403);
    expect((await coach.request.get('/api/admin/finance/reports/export?kind=orders', { headers: ORIGIN })).status()).toBe(403);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  const ids = await setup(browser);
  // Eight companies buy over the last four weeks; one gets part of its money back.
  const names = ['[آزمایشی] شرکت صادراتی آفتاب', '[آزمایشی] زعفران سپید اصفهان', '[آزمایشی] فرش دستباف نقش جهان', '[آزمایشی] صنایع غذایی زاینده‌رود', '[آزمایشی] پسته‌ی ممتاز رفسنجان', '[آزمایشی] کاشی هنری چهلستون', '[آزمایشی] گز و شیرینی سپاهان', '[آزمایشی] نساجی پارس مهر'];
  const orders: string[] = [];
  let refundTarget: { page: Page; id: string } | null = null;
  for (const [i, n] of names.entries()) {
    const p = await buyer(browser, n);
    orders.push(await buy(p, ids[COURSE]!, i % 3 === 0 ? 'WELCOME-50' : ''));
    if (i % 2 === 0) {
      const id = await buy(p, ids[SECOND]!);
      orders.push(id);
      if (!refundTarget) refundTarget = { page: p, id };
    }
    await p.context().close();
  }
  const fin = await staff(browser, ACCOUNTS.financeAdmin);
  const ob = await (await fin.request.get(`/api/admin/finance/orders/${refundTarget!.id}`, { headers: ORIGIN })).json();
  const main = ob.payments.find((p: { status: string }) => p.status === 'succeeded');
  const r = await fin.request.post(`/api/admin/finance/orders/${refundTarget!.id}/payments/${main.id}/refund`, { data: { full: false, amountToman: '600000', reason: '[آزمایشی] دو نفر از تیم در دوره شرکت نکردند', idempotencyKey: `e2e-rf-${Date.now()}`, version: ob.version }, headers: ORIGIN });
  expect(r.status(), await r.text()).toBe(200);
  const companyId = ob.companyId as string;

  // Local only: spread these test orders over the past weeks so the chart shows a real month (dates only, no amounts).
  if (process.env.DATABASE_URL) {
    const list = orders.map((id) => `'${id}'`).join(',');
    const sql = `with o as (select id, (row_number() over (order by seq))::int as n from orders where id in (${list}))
      update orders set "createdAt" = "createdAt" - (o.n * interval '2 days' + interval '2 hours'), "paidAt" = "paidAt" - (o.n * interval '2 days') from o where orders.id = o.id;
      update payment_transactions p set "createdAt" = p."createdAt" - (now() - o."paidAt"), "verifiedAt" = o."paidAt" from orders o where p."orderId" = o.id and o.id in (${list});`;
    execFileSync('psql', [process.env.DATABASE_URL, '-q', '-c', sql]);
  }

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
  await shoot(fin, 'finance-report', '/admin/finance/reports', true);
  await shoot(fin, 'finance-report-course', `/admin/finance/reports?course=${ids[SECOND]}`, false);
  await shoot(fin, 'finance-report-company', `/admin/finance/reports?company=${companyId}`, false);
  await shoot(fin, 'finance-report-year', `/admin/finance/reports?from=2026-03-21&to=${new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(new Date())}`, false);
  await shoot(fin, 'finance-report-empty', '/admin/finance/reports?from=2025-01-01&to=2025-01-31', false);

  await fin.goto('/admin/finance/reports');
  await fin.getByRole('button', { name: 'بازه‌ی دلخواه' }).click();
  await fin.waitForTimeout(300);
  await fin.screenshot({ path: `${OUT}/finance-report-custom-range--desktop-light.jpg`, type: 'jpeg', quality: 80 });
});
