import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN, PDF } from './company-helpers';
import { staff } from './admission-helpers';

/** Checkpoint 7.2a: support tickets (P-60) → docs/reviews/7.2a/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/7.2a');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

type Cat = { id: string; name: string };
async function categories(page: Page): Promise<Cat[]> {
  return (await (await page.request.get('/api/workspace/company/support', { headers: ORIGIN })).json()).categories;
}
async function open(page: Page, categoryId: string, subject: string, body: string, withFile = false): Promise<string> {
  const fileIds: string[] = [];
  if (withFile) {
    const f = await page.request.post('/api/workspace/company/support/files?name=' + encodeURIComponent('تصویر-خطا.pdf'), { data: PDF, headers: { ...ORIGIN, 'content-type': 'application/octet-stream' } });
    expect(f.status(), await f.text()).toBe(201);
    fileIds.push((await f.json()).id);
  }
  const res = await page.request.post('/api/workspace/company/support', { data: { categoryId, subject, body, fileIds }, headers: ORIGIN });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()).id;
}
async function adminView(agent: Page, id: string) {
  return (await agent.request.get(`/api/admin/support/tickets/${id}`, { headers: ORIGIN })).json();
}

test.describe('support tickets', () => {
  test('a company opens a ticket, support answers with a note and a reply, the company closes and rates it', async ({ browser }) => {
    test.setTimeout(180_000);
    const company = await staff(browser, ACCOUNTS.companyL3);
    const subject = `[آزمایشی] فاکتور صادر نشد ${Date.now().toString(36)}`;

    // The user menu leads to support; a new ticket from the form.
    await company.goto('/workspace');
    await company.locator('button[aria-haspopup="menu"]').click();
    await company.getByRole('menuitem', { name: 'راهنما و پشتیبانی' }).click();
    await company.waitForURL('**/workspace/support');
    await expect(company.getByRole('heading', { name: 'پشتیبانی', level: 1 })).toBeVisible();
    await company.getByRole('link', { name: 'تیکت جدید' }).click();
    await company.waitForURL('**/workspace/support/new');
    await company.getByRole('radio', { name: 'مالی و پرداخت' }).check();
    await company.getByRole('textbox', { name: 'موضوع' }).fill(subject);
    await company.getByRole('textbox', { name: 'شرح' }).fill('[آزمایشی] پرداخت موفق بود ولی فاکتور نهایی در سوابق مالی دیده نمی‌شود.');
    await company.getByRole('button', { name: 'ثبت تیکت' }).click();
    await company.waitForURL(/\/workspace\/support\/[0-9a-f-]{36}$/);
    const id = company.url().split('/').pop()!;
    await expect(company.getByRole('heading', { name: subject })).toBeVisible();
    await expect(company.getByText('در صف پشتیبانی').first()).toBeVisible();

    // Support: queue, internal note (hidden from the company), reply asking for more.
    const agent = await staff(browser, ACCOUNTS.supportAgent);
    await agent.goto('/admin/support');
    await agent.getByRole('searchbox', { name: 'جست‌وجوی تیکت' }).fill(subject);
    await agent.getByRole('link', { name: subject }).first().click();
    await agent.waitForURL(`**/admin/support/${id}`);
    await agent.getByRole('switch', { name: /یادداشت داخلی/ }).check();
    await agent.getByRole('textbox', { name: 'یادداشت' }).fill('[آزمایشی] درگاه آزمایشی؛ صدور فاکتور را با واحد مالی چک کنم.');
    await agent.getByRole('button', { name: 'ثبت یادداشت' }).click();
    await expect(agent.getByText('[آزمایشی] درگاه آزمایشی؛ صدور فاکتور را با واحد مالی چک کنم.')).toBeVisible();
    await agent.getByRole('textbox', { name: 'پیام' }).fill('[آزمایشی] لطفاً شماره‌ی سفارش را بفرستید.');
    await agent.getByLabel('وضعیت پس از ارسال').selectOption('waiting_user');
    await agent.getByRole('button', { name: 'ارسال پاسخ' }).click();
    await expect(agent.getByText('[آزمایشی] لطفاً شماره‌ی سفارش را بفرستید.')).toBeVisible();
    let v = await adminView(agent, id);
    expect(v.status).toBe('waiting_user');
    expect(v.assignee?.name).toBeTruthy();

    // Company: sees the reply, not the note; answers; closes and rates.
    await company.reload();
    await expect(company.getByText('پشتیبانی منتظر پاسخ شماست')).toBeVisible();
    await expect(company.getByText('[آزمایشی] لطفاً شماره‌ی سفارش را بفرستید.')).toBeVisible();
    await expect(company.getByText('واحد مالی چک کنم')).toHaveCount(0);
    await company.getByRole('textbox', { name: 'پیام' }).fill('[آزمایشی] شماره‌ی سفارش: ORD-000042');
    await company.getByRole('button', { name: 'ارسال پاسخ' }).click();
    await expect(company.getByText('[آزمایشی] شماره‌ی سفارش: ORD-000042')).toBeVisible();
    v = await adminView(agent, id);
    expect(v.status).toBe('open');
    await company.waitForLoadState('networkidle');
    const closing = company.waitForResponse((r) => r.url().endsWith('/close'));
    await company.getByRole('button', { name: /مشکل حل شد/ }).click();
    expect((await closing).status()).toBe(200);
    await expect(company.getByText('این تیکت بسته شده است')).toBeVisible();
    await company.getByRole('radio', { name: /۵ از ۵/ }).check({ force: true });
    await company.getByRole('button', { name: 'ثبت امتیاز' }).click();
    await expect(company.getByText('امتیاز شما: ۵ از ۵. ممنون از بازخوردتان.')).toBeVisible();

    // Access: a coach has no ticket admin; another company cannot open this ticket.
    const coach = await staff(browser, ACCOUNTS.coach);
    expect((await coach.request.get('/api/admin/support/tickets', { headers: ORIGIN })).status()).toBe(403);
    const other = await staff(browser, ACCOUNTS.companyL1);
    expect((await other.request.get(`/api/workspace/company/support/${id}`, { headers: ORIGIN })).status()).toBe(404);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  // Local only: start from an empty support desk so the shots show only this scenario.
  if (process.env.DATABASE_URL) execFileSync('psql', [process.env.DATABASE_URL, '-q', '-c', 'delete from ticket_events; delete from ticket_messages; delete from support_tickets;']);
  const company = await staff(browser, ACCOUNTS.companyL3);
  const agent = await staff(browser, ACCOUNTS.supportAgent);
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

  await shoot(company, 'company-support-empty', '/workspace/support', false);
  await shoot(company, 'company-support-new', '/workspace/support/new', false);

  const cats = await categories(company);
  const cat = (name: string) => cats.find((c) => c.name === name)!.id;
  const t1 = await open(company, cat('مالی و پرداخت'), '[آزمایشی] فاکتور نهایی سفارش دوره صادر نشد', '[آزمایشی] پرداخت دوره‌ی «مذاکره با خریدار خارجی» موفق بود ولی فاکتور نهایی در سوابق مالی دیده نمی‌شود. تصویر صفحه پیوست است.', true);
  const t2 = await open(company, cat('دسترسی به حساب'), '[آزمایشی] افزودن عضو جدید به تیم شرکت', '[آزمایشی] مدیر بازرگانی ما پیامک ورود را دریافت نمی‌کند؛ شماره را درست وارد کرده‌ایم.');
  const t3 = await open(company, cat('استفاده از سامانه'), '[آزمایشی] گزارش دوره‌ای را کجا ارسال کنیم؟', '[آزمایشی] در بخش وظایف، گزارش ماه دوم را پیدا نمی‌کنیم.');
  const t4 = await open(company, cat('مشکل فنی'), '[آزمایشی] ویدئوی درس سوم پخش نمی‌شود', '[آزمایشی] ویدئو بعد از چند ثانیه متوقف می‌شود و خطای بارگذاری می‌دهد.');

  const put = async (id: string, data: object) => {
    const v = await adminView(agent, id);
    const r = await agent.request.put(`/api/admin/support/tickets/${id}`, { data: { ...data, version: v.version }, headers: ORIGIN });
    expect(r.status(), await r.text()).toBe(200);
  };
  const say = async (id: string, body: string, extra: object = {}) => {
    const r = await agent.request.post(`/api/admin/support/tickets/${id}/messages`, { data: { body, ...extra }, headers: ORIGIN });
    expect([200, 201], await r.text()).toContain(r.status());
  };
  await put(t1, { priority: 'important' });
  await say(t1, '[آزمایشی] درگاه فعلی آزمایشی است؛ با واحد مالی هماهنگ می‌کنم که فاکتور دستی بررسی شود.', { internal: true });
  await say(t1, '[آزمایشی] سلام، درخواست شما بررسی شد. لطفاً شماره‌ی سفارش را بفرستید تا فاکتور را دوباره صادر کنیم.', { status: 'waiting_user' });
  await put(t4, { priority: 'urgent' });
  await say(t3, '[آزمایشی] گزارش‌های دوره‌ای در «وظایف و گزارش‌دهی»، زبانه‌ی «گزارش‌های دوره‌ای» هستند. اگر هنوز پیدا نمی‌شود، خبر بدهید.');
  const c3 = await company.request.get(`/api/workspace/company/support/${t3}`, { headers: ORIGIN });
  await company.request.post(`/api/workspace/company/support/${t3}/close`, { data: { version: (await c3.json()).version }, headers: ORIGIN });
  await company.request.post(`/api/workspace/company/support/${t3}/rating`, { data: { rating: 5, comment: '[آزمایشی] پاسخ سریع و دقیق بود.' }, headers: ORIGIN });
  void t2;

  await shoot(company, 'company-support', '/workspace/support', true);
  await shoot(company, 'company-ticket', `/workspace/support/${t1}`, true);
  await shoot(company, 'company-ticket-closed', `/workspace/support/${t3}`, false);
  await shoot(agent, 'admin-support', '/admin/support', true);
  await shoot(agent, 'admin-ticket', `/admin/support/${t1}`, true);
  await shoot(agent, 'admin-support-closed', '/admin/support?filter=closed', false);
});
