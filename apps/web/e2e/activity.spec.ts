import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN } from './company-helpers';
import { staff } from './admission-helpers';

/** Checkpoint 7.3a: activity history (P-62) → docs/reviews/7.3a/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/7.3a');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

test('a system admin filters the activity history and opens a change; finance cannot', async ({ browser }) => {
  test.setTimeout(120_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  // Make a fresh, recognisable change: support working hours (before/after recorded).
  const cur = await (await admin.request.get('/api/admin/support/hours', { headers: ORIGIN })).json();
  const days = Object.fromEntries(['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'].map((d) => [d, { open: d !== 'fri', from: '08:00', to: d === 'thu' ? '12:00' : '16:00' }]));
  expect((await admin.request.put('/api/admin/support/hours', { data: { days, holidays: [], notice: `[آزمایشی] ${Date.now()}`, version: cur.version }, headers: ORIGIN })).status()).toBe(200);

  await admin.goto('/admin/reports');
  await admin.getByRole('link', { name: /تاریخچه‌ی فعالیت/ }).click();
  await admin.waitForURL('**/admin/reports/activity');
  await expect(admin.getByRole('heading', { name: 'تاریخچه‌ی فعالیت', level: 1 })).toBeVisible();
  await admin.getByRole('combobox', { name: 'بخش' }).selectOption({ label: 'تنظیمات پشتیبانی' });
  await admin.waitForURL(/group=support/);
  const entry = admin.getByRole('list', { name: 'سوابق فعالیت' }).getByRole('listitem').first();
  await expect(entry.getByText('support.hours')).toBeVisible();
  await entry.getByText('تغییرها و جزئیات').click();
  await expect(entry.getByRole('cell', { name: 'notice' })).toBeVisible();
  // Filter by the person who did it.
  await entry.getByRole('link', { name: 'مدیر ارشد آزمایشی' }).click();
  await admin.waitForURL(/actor=/);
  await expect(admin.getByText('فعالیت‌های مدیر ارشد آزمایشی')).toBeVisible();

  const finance = await staff(browser, ACCOUNTS.financeAdmin);
  expect((await finance.request.get('/api/admin/reports/activity', { headers: ORIGIN })).status()).toBe(403);
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(600_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  const shoot = async (page: Page, name: string, url: string, all: boolean, open = false) => {
    for (const theme of ['light', 'dark'] as const) {
      await page.context().addCookies([{ name: 'radar_theme', value: theme, url: 'http://localhost:3000' }]);
      await page.request.patch('/api/me/preferences', { data: { theme, calendar: 'jalali' }, headers: ORIGIN });
      for (const vp of VIEWPORTS) {
        if (!all && !(theme === 'light' && vp.name !== 'tablet')) continue;
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(url);
        await page.waitForLoadState('networkidle');
        if (open) await page.getByText(/تغییرها و جزئیات/).first().click();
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
  await shoot(admin, 'activity', '/admin/reports/activity', true);
  await shoot(admin, 'activity-change', '/admin/reports/activity?group=support', true, true);
  await shoot(admin, 'activity-empty', '/admin/reports/activity?from=2020-01-01&to=2020-01-02', false);
  const fin = await staff(browser, ACCOUNTS.financeAdmin);
  await shoot(fin, 'reports-home-finance', '/admin/reports', false);
});
