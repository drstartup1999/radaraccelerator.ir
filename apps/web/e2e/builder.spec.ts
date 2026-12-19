import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN } from './company-helpers';
import { staff } from './admission-helpers';

/** Checkpoint 7.3b: report builder (P-63) → docs/reviews/7.3b/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/7.3b');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];
const href = (def: object, saved?: string) => `/admin/reports/builder?${new URLSearchParams({ r: JSON.stringify(def), ...(saved ? { saved } : {}) })}`;
const PARTICIPANTS = { source: 'enrollments', columns: ['company', 'program', 'position', 'enrolledAt', 'members', 'coaches'], filters: [{ field: 'position', op: 'in', values: ['participant', 'graduated'] }], match: 'all', sort: { field: 'company', dir: 'asc' }, q: '' };
const ORDERS = { source: 'orders', columns: ['number', 'company', 'title', 'status', 'total', 'paidAt'], filters: [], match: 'all', sort: { field: 'createdAt', dir: 'desc' }, q: '' };

async function cleanup(page: Page) {
  const home = await (await page.request.get('/api/admin/reports/builder', { headers: ORIGIN })).json();
  for (const s of home.saved) if (s.mine && s.name.startsWith('[آزمایشی]')) await page.request.delete(`/api/admin/reports/saved/${s.id}`, { headers: ORIGIN });
}

test('an admin builds, filters, saves and exports a report; finance sees only its source', async ({ browser }) => {
  test.setTimeout(120_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  await cleanup(admin);
  await admin.goto('/admin/reports');
  await admin.getByRole('link', { name: /گزارش‌ساز/ }).click();
  await admin.waitForURL('**/admin/reports/builder');
  await expect(admin.getByRole('heading', { name: 'گزارش‌ساز', level: 1 })).toBeVisible();
  await admin.getByRole('link', { name: /شرکت‌ها و چرخه‌ی عمر/ }).click();
  await admin.waitForURL(/source=enrollments/);
  await expect(admin.getByRole('table', { name: /نتیجه‌ی گزارش/ })).toBeVisible();

  // A filter on the lifecycle position, then show it.
  await admin.getByRole('button', { name: 'افزودن فیلتر' }).click();
  await admin.getByRole('combobox', { name: 'ستون فیلتر 1' }).selectOption({ label: 'سطح و وضعیت' });
  await admin.getByRole('group', { name: 'گزینه‌های سطح و وضعیت' }).getByRole('button', { name: /شرکت‌کننده‌ی فعال/ }).click();
  await admin.getByRole('button', { name: 'نمایش گزارش' }).click();
  await admin.waitForURL(/r=/);
  const table = admin.getByRole('table', { name: /نتیجه‌ی گزارش/ });
  await expect(table).toBeVisible();
  const positions = await table.locator('tbody tr td:nth-child(3)').allInnerTexts();
  expect(positions.length).toBeGreaterThan(0);
  expect(positions.every((t) => t.includes('شرکت‌کننده‌ی فعال'))).toBe(true);

  // A filter without a value is caught before it runs.
  await admin.getByRole('button', { name: 'افزودن فیلتر' }).click();
  await admin.getByRole('combobox', { name: 'ستون فیلتر 2' }).selectOption({ label: 'شرکت' });
  await admin.getByRole('button', { name: 'نمایش گزارش' }).click();
  await expect(admin.getByText('گزارش را نمی‌شود ساخت')).toBeVisible();
  await admin.getByRole('button', { name: 'حذف فیلتر 2' }).click();

  // Save it, shared; it opens from the list.
  await admin.getByRole('button', { name: 'ذخیره‌ی گزارش' }).click();
  await admin.getByRole('textbox', { name: /نام گزارش/ }).fill('[آزمایشی] شرکت‌کنندگان فعال');
  await admin.getByRole('switch', { name: 'اشتراک با مدیران دیگر' }).check();
  await admin.getByRole('dialog').getByRole('button', { name: 'ذخیره' }).click();
  await admin.waitForURL(/saved=/);
  await expect(admin.getByRole('heading', { name: '[آزمایشی] شرکت‌کنندگان فعال' })).toBeVisible();
  await expect(admin.getByRole('button', { name: 'ذخیره‌ی تغییرات' })).toBeVisible();

  // Export: a CSV with the chosen columns.
  const csv = await admin.request.get(`/api/admin/reports/builder/export?${new URLSearchParams({ r: JSON.stringify(PARTICIPANTS) })}`, { headers: ORIGIN });
  expect(csv.status()).toBe(200);
  expect((await csv.text()).split('\r\n')[0]).toContain('شرکت,برنامه,سطح و وضعیت');

  await admin.goto('/admin/reports/builder');
  await expect(admin.getByRole('link', { name: '[آزمایشی] شرکت‌کنندگان فعال' })).toBeVisible();

  // The finance admin: only finance is open, and no export.
  const fin = await staff(browser, ACCOUNTS.financeAdmin);
  await fin.goto('/admin/reports/builder');
  await expect(fin.getByRole('link', { name: /سفارش‌ها و پرداخت‌ها/ })).toBeVisible();
  await expect(fin.getByRole('link', { name: /شرکت‌ها و چرخه‌ی عمر/ })).toHaveCount(0);
  await expect(fin.getByText('منبع بسته').first()).toBeVisible();
  await fin.goto(href(ORDERS));
  await expect(fin.getByText('خروجی نیاز به مجوز دارد')).toBeVisible();
  await fin.goto(href(PARTICIPANTS));
  await expect(fin.getByText(/برای شما بسته است/)).toBeVisible();
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(600_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  await cleanup(admin);
  const saved = await (await admin.request.post('/api/admin/reports/saved', { data: { name: '[آزمایشی] شرکت‌کنندگان و فارغ‌التحصیلان', description: 'برای جلسه‌ی ماهانه‌ی برنامه.', shared: true, definition: PARTICIPANTS }, headers: ORIGIN })).json();
  await admin.request.post('/api/admin/reports/saved', { data: { name: '[آزمایشی] سفارش‌های اخیر', shared: false, definition: ORDERS }, headers: ORIGIN });
  const shoot = async (page: Page, name: string, url: string, all: boolean, after?: (p: Page) => Promise<void>) => {
    for (const theme of ['light', 'dark'] as const) {
      await page.context().addCookies([{ name: 'radar_theme', value: theme, url: 'http://localhost:3000' }]);
      await page.request.patch('/api/me/preferences', { data: { theme, calendar: 'jalali' }, headers: ORIGIN });
      for (const vp of VIEWPORTS) {
        if (!all && !(theme === 'light' ? vp.name !== 'tablet' : vp.name === 'mobile')) continue;
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(url);
        await page.waitForLoadState('networkidle');
        if (after) await after(page);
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
  await shoot(admin, 'reports-home', '/admin/reports', false);
  await shoot(admin, 'builder', '/admin/reports/builder', true);
  await shoot(admin, 'builder-participants', href(PARTICIPANTS, saved.id), true);
  await shoot(admin, 'builder-orders', href(ORDERS), true);
  await shoot(admin, 'builder-filters', href({ ...ORDERS, filters: [{ field: 'status', op: 'in', values: ['paid', 'refunded'] }, { field: 'total', op: 'gte', value: '1000000' }, { field: 'createdAt', op: 'gte', value: '2026-01-01' }], match: 'any' }), false);
  await shoot(admin, 'builder-empty', href({ ...PARTICIPANTS, q: 'نام‌ناموجود' }), false);
  await shoot(admin, 'builder-save', href(ORDERS), false, async (p) => {
    await p.getByRole('button', { name: 'ذخیره‌ی گزارش' }).click();
    await p.getByRole('textbox', { name: /نام گزارش/ }).fill('سفارش‌های پرداخت‌شده‌ی پاییز');
  });
  const fin = await staff(browser, ACCOUNTS.financeAdmin);
  await shoot(fin, 'builder-finance', '/admin/reports/builder', false);
  await shoot(fin, 'builder-locked', href(PARTICIPANTS), false);
  await cleanup(admin);
});
