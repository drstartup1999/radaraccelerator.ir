import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN } from './company-helpers';
import { staff } from './admission-helpers';

/** Checkpoint 7.4b: notification management (P-70) → docs/reviews/7.4b/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/7.4b');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

test('notification settings: edit wording and channels; history shows SMS not sent without a provider', async ({ browser }) => {
  test.setTimeout(300_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  const company = await staff(browser, ACCOUNTS.companyL3);
  const agent = await staff(browser, ACCOUNTS.supportAgent);

  await admin.goto('/admin/support');
  await admin.getByRole('navigation', { name: 'بخش‌های پشتیبانی' }).getByRole('link', { name: 'اعلان‌ها' }).click();
  await admin.waitForURL('**/admin/support/notifications');
  await expect(admin.getByText('سرویس پیامک و ایمیل هنوز وصل نشده است')).toBeVisible();
  await admin.getByRole('button', { name: 'ویرایش اعلان «پاسخ پشتیبانی به تیکت»' }).click();
  const dlg = admin.getByRole('dialog');
  await dlg.locator('#ns-body').fill('کارشناس پشتیبانی به «{subject}» پاسخ داد؛ برای دیدن پاسخ وارد شوید.');
  await expect(dlg.getByText('کارشناس پشتیبانی به «دسترسی به دوره» پاسخ داد؛ برای دیدن پاسخ وارد شوید.')).toBeVisible();
  await dlg.getByRole('checkbox', { name: 'پیامک هم فرستاده شود' }).check();
  await dlg.getByRole('button', { name: 'ذخیره' }).click();
  await expect(dlg).toBeHidden();
  await expect(admin.getByText('پیامک (سرویس وصل نیست)')).toBeVisible();

  const cats = (await (await company.request.get('/api/workspace/company/support', { headers: ORIGIN })).json()).categories;
  const ticket = await (await company.request.post('/api/workspace/company/support', { data: { categoryId: cats[0].id, subject: '[آزمایشی] دسترسی به دوره‌ی بازاریابی', body: 'پس از خرید، دوره هنوز قفل است.' }, headers: ORIGIN })).json();
  expect((await agent.request.post(`/api/admin/support/tickets/${ticket.id}/messages`, { data: { body: 'دسترسی باز شد.' }, headers: ORIGIN })).status()).toBe(200);

  await admin.goto('/admin/support/notifications/history');
  await expect(admin.getByRole('table', { name: 'سابقه‌ی اعلان‌ها' }).getByText('پیامک: فرستاده نشد').first()).toBeVisible();
  await admin.locator('#nh-type').selectOption('ticket.replied');
  await admin.waitForURL('**/history?type=ticket.replied');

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
  await shoot(admin, 'notification-settings', '/admin/support/notifications', true);
  await shoot(admin, 'notification-dialog', '/admin/support/notifications', false, async (p) => {
    await p.getByRole('button', { name: 'ویرایش اعلان «پاسخ پشتیبانی به تیکت»' }).click();
    await expect(p.getByRole('dialog')).toBeVisible();
  });
  await shoot(admin, 'notification-history', '/admin/support/notifications/history', true);
  await shoot(admin, 'notification-history-empty', '/admin/support/notifications/history?type=refund.succeeded', false);

  // Back to the defaults so other checkpoints see the built-in wording.
  const v = await (await admin.request.get('/api/admin/notifications/settings', { headers: ORIGIN })).json();
  const row = v.items.find((i: { type: string }) => i.type === 'ticket.replied');
  expect((await admin.request.put('/api/admin/notifications/settings/ticket.replied', { data: { enabled: true, title: row.defaults.title, body: row.defaults.body, sms: false, email: false, version: row.version }, headers: ORIGIN })).status()).toBe(200);
});
