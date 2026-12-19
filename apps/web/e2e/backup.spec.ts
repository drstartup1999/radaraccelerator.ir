import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN } from './company-helpers';
import { staff } from './admission-helpers';

/** Checkpoint 7.3e: backup and recovery (P-67) → docs/reviews/7.3e/. Restore is exercised by the API tests only. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/7.3e');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

test('backup page: manual backup, schedule, restore dialog; other admins are kept out', async ({ browser }) => {
  test.setTimeout(300_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  await admin.goto('/admin/reports');
  await admin.getByRole('link', { name: /پشتیبان‌گیری و بازیابی/ }).click();
  await admin.waitForURL('**/admin/reports/backup');
  await expect(admin.getByRole('heading', { name: 'پشتیبان‌گیری و بازیابی', level: 1 })).toBeVisible();

  await admin.locator('#bk-note').fill('[آزمایشی] پیش از بازبینی ۷.۳ه');
  await admin.getByRole('button', { name: 'پشتیبان‌گیری', exact: true }).click();
  await expect(admin.getByText('نسخه‌ی پشتیبان ساخته شد')).toBeVisible({ timeout: 120_000 });
  await expect(admin.getByText('[آزمایشی] پیش از بازبینی ۷.۳ه').first()).toBeVisible();

  await admin.locator('#bk-hour').selectOption('2');
  await admin.getByRole('button', { name: 'ذخیره' }).click();
  await expect(admin.getByText('زمان‌بندی ذخیره شد')).toBeVisible();

  // The restore dialog asks for a reason and the confirmation word; it is closed here without restoring.
  await admin.getByRole('button', { name: /^بازیابی نسخه‌ی/ }).first().click();
  const dlg = admin.getByRole('dialog');
  await expect(dlg.getByText('همه‌ی داده‌ها به وضعیت این نسخه برمی‌گردند')).toBeVisible();
  await expect(dlg.getByRole('button', { name: 'بازیابی کن' })).toBeDisabled();
  await dlg.getByRole('button', { name: 'انصراف' }).click();

  const fin = await staff(browser, ACCOUNTS.financeAdmin);
  expect((await fin.request.get('/api/admin/backup', { headers: ORIGIN })).status()).toBe(403);
  await fin.goto('/admin/reports/backup');
  await expect(fin.getByText('این بخش مجوز جداگانه می‌خواهد')).toBeVisible();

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
  await shoot(admin, 'backup', '/admin/reports/backup', true);
  await shoot(admin, 'backup-restore-dialog', '/admin/reports/backup', false, async (p) => {
    await p.getByRole('button', { name: /^بازیابی نسخه‌ی/ }).first().click();
    await p.getByRole('dialog').getByRole('textbox').first().fill('[آزمایشی] بازگشت به پیش از ورود اشتباه داده‌ها');
  });
  await shoot(admin, 'reports-home', '/admin/reports', false);
  await shoot(fin, 'backup-locked', '/admin/reports/backup', false);
});
