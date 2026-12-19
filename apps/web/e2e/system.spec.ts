import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN } from './company-helpers';
import { staff } from './admission-helpers';

/** Checkpoint 7.3f: system settings and integrations (P-68) → docs/reviews/7.3f/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/7.3f');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

test('system page: integration status without secrets; other admins are kept out', async ({ browser }) => {
  test.setTimeout(300_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  await admin.goto('/admin/reports');
  await admin.getByRole('link', { name: /تنظیمات سیستم و اتصال‌ها/ }).click();
  await admin.waitForURL('**/admin/reports/system');
  await expect(admin.getByRole('heading', { name: 'تنظیمات سیستم و اتصال‌ها', level: 1 })).toBeVisible();
  for (const t of ['پیامک', 'ایمیل', 'درگاه پرداخت', 'ذخیره‌ی فایل', 'پشتیبان‌گیری']) await expect(admin.getByRole('heading', { name: t, level: 3 })).toBeVisible();
  await expect(admin.getByText('کلیدها و رمزها در پنل نیستند')).toBeVisible();
  await expect(admin.getByRole('link', { name: 'تغییر در تنظیمات مالی' })).toHaveAttribute('href', '/admin/finance/settings');
  const html = await admin.content();
  expect(html).not.toContain('postgresql://');

  const fin = await staff(browser, ACCOUNTS.financeAdmin);
  expect((await fin.request.get('/api/admin/reports/system', { headers: ORIGIN })).status()).toBe(403);
  await fin.goto('/admin/reports/system');
  await expect(fin.getByText('این بخش مجوز «مدیریت سیستم» می‌خواهد')).toBeVisible();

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
        await page.screenshot({ path: `${OUT}/${name}--${vp.name}-${theme}.jpg`, fullPage: !after, type: 'jpeg', quality: 80 });
      }
    }
    await page.context().addCookies([{ name: 'radar_theme', value: 'light', url: 'http://localhost:3000' }]);
    await page.request.patch('/api/me/preferences', { data: { theme: 'light', calendar: 'jalali' }, headers: ORIGIN });
    await page.setViewportSize({ width: 1440, height: 900 });
  };
  await shoot(admin, 'system', '/admin/reports/system', true);
  await shoot(admin, 'reports-home', '/admin/reports', false);
  await shoot(fin, 'system-locked', '/admin/reports/system', false);
});
