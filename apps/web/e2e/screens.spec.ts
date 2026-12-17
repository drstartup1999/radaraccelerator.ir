import path from 'node:path';
import { expect, test } from '@playwright/test';

/** Checkpoint 1.3: 12 key screens × viewport × theme → docs/reviews/1.3/, plus a click-through. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/1.3');
const SCREENS = [
  'home', 'program', 'login', 'company-dashboard', 'company-application', 'company-tasks',
  'coach-dashboard', 'mentor-evaluation', 'council-applicant', 'admin-users', 'admin-program-builder', 'admin-brand',
];
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

for (const s of SCREENS) {
  test(`screenshots ${s}`, async ({ page }) => {
    for (const theme of ['light', 'dark']) {
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(`/review/screens/${s}${theme === 'dark' ? '?theme=dark' : ''}`);
        await page.evaluate(() => document.fonts.ready);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${s} ${vp.name} has horizontal overflow`).toBeLessThanOrEqual(0);
        await page.screenshot({ path: path.join(OUT, `${s}--${vp.name}-${theme}.jpg`), type: 'jpeg', quality: 80, fullPage: true });
      }
    }
  });
}

test('click-through: visitor applies and reaches the company workspace', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/review/screens/home');
  await page.getByRole('link', { name: 'آشنایی با برنامه‌ها' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'برنامه‌ی شتاب‌دهی نمونه ۱' })).toBeVisible();
  await page.getByRole('main').or(page.locator('body')).getByRole('link', { name: 'شروع درخواست' }).first().click();
  await expect(page.getByRole('heading', { name: 'ورود یا ثبت‌نام' })).toBeVisible();
  await page.getByRole('link', { name: 'دریافت کد' }).click();
  await expect(page.getByRole('heading', { name: 'کد تأیید' })).toBeVisible();
  await page.screenshot({ path: path.join(OUT, 'login-code--desktop-light.jpg'), type: 'jpeg', quality: 80 });
  await page.getByRole('link', { name: 'ورود', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'سلام، خوش آمدید' })).toBeVisible();
  await page.getByRole('link', { name: 'ادامه‌ی کارهای این فاز' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'وظایف و گزارش‌دهی' })).toBeVisible();
  await page.getByRole('tab', { name: /انجام‌شده/ }).click();
  await expect(page.getByText('ثبت برند در بازار هدف')).toBeVisible();
});
