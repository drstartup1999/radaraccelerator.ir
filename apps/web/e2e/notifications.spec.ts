import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN } from './company-helpers';
import { staff } from './admission-helpers';

/** Checkpoint 7.4a: in-app notifications (P-69) → docs/reviews/7.4a/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/7.4a');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

test('bell and notifications page: support replies and a new task reach the company; opening one marks it read', async ({ browser }) => {
  test.setTimeout(300_000);
  const company = await staff(browser, ACCOUNTS.companyL3);
  const agent = await staff(browser, ACCOUNTS.supportAgent);
  const coach = await staff(browser, ACCOUNTS.coach);

  // Real events: a ticket answered by support, its status moved on, and a task from the coach.
  const cats = (await (await company.request.get('/api/workspace/company/support', { headers: ORIGIN })).json()).categories;
  const ticket = await (await company.request.post('/api/workspace/company/support', { data: { categoryId: cats[0].id, subject: '[آزمایشی] فاکتور سفارش دیده نمی‌شود', body: 'پس از پرداخت، فاکتور در صفحه‌ی سفارش نیست.' }, headers: ORIGIN })).json();
  expect((await agent.request.post(`/api/admin/support/tickets/${ticket.id}/messages`, { data: { body: 'فاکتور صادر شد؛ صفحه را دوباره باز کنید.' }, headers: ORIGIN })).status()).toBe(200);
  const cur = await (await agent.request.get(`/api/admin/support/tickets/${ticket.id}`, { headers: ORIGIN })).json();
  expect((await agent.request.put(`/api/admin/support/tickets/${ticket.id}`, { data: { status: 'waiting_user', version: cur.version }, headers: ORIGIN })).status()).toBe(200);
  const companyId = (await (await company.request.get('/api/workspace/company/dashboard', { headers: ORIGIN })).json()).company.id;
  const task = await coach.request.post(`/api/coach/monitoring/${companyId}/tasks`, { data: { title: '[آزمایشی] فهرست بازارهای هدف', description: 'سه بازار هدف اول را با دلیل انتخاب بنویسید.' }, headers: ORIGIN });
  expect(task.status()).toBe(201);
  // The company replies: the agent who took the ticket hears it in the admin workspace.
  expect((await company.request.post(`/api/workspace/company/support/${ticket.id}/messages`, { data: { body: 'دیدیم، ممنون.' }, headers: ORIGIN })).status()).toBe(200);

  await company.goto('/workspace/support');
  const bell = company.getByRole('button', { name: /^اعلان‌ها/ });
  await expect(bell).toHaveAccessibleName(/۳ خوانده‌نشده/);
  await bell.click();
  const pop = company.getByRole('dialog', { name: 'اعلان‌ها' });
  await expect(pop.getByText('وظیفه‌ی «[آزمایشی] فهرست بازارهای هدف» برای شرکت شما ثبت شد.')).toBeVisible();
  await pop.getByText('پشتیبانی به تیکت «[آزمایشی] فاکتور سفارش دیده نمی‌شود» پاسخ داد.').click();
  await company.waitForURL(`**/workspace/support/${ticket.id}`);
  await expect(company.getByRole('button', { name: /^اعلان‌ها/ })).toHaveAccessibleName(/۲ خوانده‌نشده/);

  await company.goto('/workspace/notifications?unread=1');
  await expect(company.getByRole('heading', { name: 'اعلان‌ها', level: 1 })).toBeVisible();
  await expect(company.getByRole('list', { name: 'اعلان‌ها' }).getByRole('listitem')).toHaveCount(2);

  await agent.goto('/admin/support');
  await agent.getByRole('button', { name: /^اعلان‌ها/ }).click();
  await expect(agent.getByRole('dialog', { name: 'اعلان‌ها' }).getByText('شرکت به تیکت «[آزمایشی] فاکتور سفارش دیده نمی‌شود» پاسخ داد.')).toBeVisible();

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
  const openBell = async (p: Page) => {
    await p.getByRole('button', { name: /^اعلان‌ها/ }).click();
    await expect(p.getByRole('dialog', { name: 'اعلان‌ها' }).getByRole('listitem').first()).toBeVisible();
  };
  await shoot(company, 'bell', '/workspace/dashboard', true, openBell);
  await shoot(company, 'notifications', '/workspace/notifications', true);
  await shoot(agent, 'bell-admin', '/admin/support', false, openBell);
  await shoot(coach, 'notifications-empty', '/coach/notifications', false);
});
