import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN } from './company-helpers';
import { staff } from './admission-helpers';

/** Checkpoint 7.4c: announcements and evaluation requests (P-71) → docs/reviews/7.4c/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/7.4c');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

test('announcements: the team sends one to a program; its companies get a notification and keep it in their history', async ({ browser }) => {
  test.setTimeout(300_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  const company = await staff(browser, ACCOUNTS.companyL3);

  await admin.goto('/admin/support');
  await admin.getByRole('navigation', { name: 'بخش‌های پشتیبانی' }).getByRole('link', { name: 'اطلاعیه‌ها' }).click();
  await admin.waitForURL('**/admin/support/announcements');
  const program = (await (await company.request.get('/api/workspace/company/dashboard', { headers: ORIGIN })).json());
  const v = await (await admin.request.get('/api/admin/announcements', { headers: ORIGIN })).json();
  const target = v.programs.find((p: { participants: number; title: string }) => p.participants > 0 && JSON.stringify(program).includes(p.title)) ?? v.programs.find((p: { participants: number }) => p.participants > 0);
  await admin.locator('#an-program').selectOption(target.id);
  await admin.locator('#an-title').fill('[آزمایشی] جلسه‌ی عمومی تیم‌ها، پنج‌شنبه');
  await admin.locator('#an-body').fill('جلسه‌ی عمومی همه‌ی تیم‌های برنامه پنج‌شنبه‌ی این هفته ساعت ۱۰ برگزار می‌شود. دستور جلسه و پیوند آن در تقویم شما ثبت شده است.');
  await admin.getByRole('button', { name: 'فرستادن اطلاعیه' }).click();
  await expect(admin.getByText(/این اطلاعیه برای اعضای .* شرکت فرستاده می‌شود/)).toBeVisible();
  await admin.getByRole('button', { name: 'بفرست' }).click();
  await expect(admin.getByText('اطلاعیه فرستاده شد')).toBeVisible();
  await expect(admin.getByRole('list', { name: 'اطلاعیه‌های فرستاده‌شده' }).getByText('[آزمایشی] جلسه‌ی عمومی تیم‌ها، پنج‌شنبه').first()).toBeVisible();

  await company.goto('/workspace/dashboard');
  await company.getByRole('button', { name: /^اعلان‌ها/ }).click();
  await company.getByRole('dialog', { name: 'اعلان‌ها' }).getByText('«[آزمایشی] جلسه‌ی عمومی تیم‌ها، پنج‌شنبه»').first().click();
  await company.waitForURL('**/workspace/communication/announcements');
  await expect(company.getByRole('list', { name: 'اطلاعیه‌ها' }).getByText('[آزمایشی] جلسه‌ی عمومی تیم‌ها، پنج‌شنبه').first()).toBeVisible();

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
  await shoot(admin, 'announcements-admin', '/admin/support/announcements', true);
  await shoot(admin, 'announcements-confirm', '/admin/support/announcements', false, async (p) => {
    await p.locator('#an-title').fill('[آزمایشی] مهلت گزارش فصل اول');
    await p.locator('#an-body').fill('گزارش فصل اول تا پایان هفته‌ی آینده در بخش وظایف و گزارش‌دهی ثبت شود.');
    await p.getByRole('button', { name: 'فرستادن اطلاعیه' }).click();
  });
  await shoot(company, 'announcements-company', '/workspace/communication/announcements', true);
});
