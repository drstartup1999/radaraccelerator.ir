import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN } from './company-helpers';
import { staff } from './admission-helpers';

/** Checkpoint 7.2b: canned responses, categories, working hours and the support performance report (P-61) → docs/reviews/7.2b/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/7.2b');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];
const DAYS = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'];
const week = (open: boolean) => Object.fromEntries(DAYS.map((d) => [d, { open, from: '08:00', to: '16:00' }]));

async function putHours(agent: Page, data: object) {
  const cur = await (await agent.request.get('/api/admin/support/hours', { headers: ORIGIN })).json();
  const r = await agent.request.put('/api/admin/support/hours', { data: { ...data, version: cur.version }, headers: ORIGIN });
  expect(r.status(), await r.text()).toBe(200);
}

test.describe('support desk', () => {
  test('support sets hours, adds a category and a canned answer, and uses it in a reply; the company sees the status', async ({ browser }) => {
    test.setTimeout(180_000);
    const agent = await staff(browser, ACCOUNTS.supportAgent);
    const stamp = Date.now().toString(36);

    // Working hours: every day closed → companies see "outside working hours" and can still file tickets.
    await agent.goto('/admin/support/hours');
    await expect(agent.getByRole('heading', { name: 'ساعات کاری پشتیبانی', level: 1 })).toBeVisible();
    for (const d of ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه']) {
      const box = agent.getByRole('checkbox', { name: d, exact: true });
      if (await box.isChecked()) await box.uncheck();
    }
    await agent.getByLabel('پیام برای شرکت‌ها').fill('[آزمایشی] پاسخ تیکت‌ها در ساعات کاری داده می‌شود.');
    await agent.getByRole('button', { name: 'ذخیره‌ی ساعات کاری' }).click();
    await expect(agent.getByText('ذخیره شد', { exact: true })).toBeVisible();

    // A category and a canned response.
    const cat = `[آزمایشی] دوره‌ها ${stamp}`;
    await agent.goto('/admin/support/categories');
    await agent.getByRole('button', { name: 'دسته‌ی تازه' }).click();
    await agent.getByRole('textbox', { name: 'نام دسته' }).fill(cat);
    await agent.getByRole('textbox', { name: /توضیح برای شرکت‌ها/ }).fill('[آزمایشی] خرید و دسترسی به دوره‌ها.');
    await agent.getByRole('button', { name: 'ذخیره' }).click();
    await expect(agent.getByText(cat)).toBeVisible();
    const title = `[آزمایشی] درخواست شماره‌ی سفارش ${stamp}`;
    await agent.goto('/admin/support/responses');
    await agent.getByRole('button', { name: 'پاسخ آماده‌ی تازه' }).click();
    await agent.getByRole('textbox', { name: 'عنوان' }).fill(title);
    await agent.getByRole('textbox', { name: 'متن پاسخ' }).fill('[آزمایشی] لطفاً شماره‌ی سفارش را بفرستید تا پیگیری کنیم.');
    await agent.getByRole('combobox', { name: 'دسته' }).selectOption({ label: cat });
    await agent.getByRole('button', { name: 'ذخیره' }).click();
    await expect(agent.getByText(title)).toBeVisible();

    // The company: outside hours, new category, files a ticket anyway.
    const company = await staff(browser, ACCOUNTS.companyL3);
    await company.goto('/workspace/support/new');
    await expect(company.getByText('الان بیرون از ساعات کاری پشتیبانی است')).toBeVisible();
    await company.getByRole('radio', { name: cat }).check();
    await company.getByRole('textbox', { name: 'موضوع' }).fill(`[آزمایشی] دوره باز نمی‌شود ${stamp}`);
    await company.getByRole('textbox', { name: 'شرح' }).fill('[آزمایشی] بعد از خرید، دوره در مرکز آموزش دیده نمی‌شود.');
    await company.getByRole('button', { name: 'ثبت تیکت' }).click();
    await company.waitForURL(/\/workspace\/support\/[0-9a-f-]{36}$/);
    const id = company.url().split('/').pop()!;

    // The agent inserts the canned answer and sends it.
    await agent.goto(`/admin/support/${id}`);
    await agent.getByRole('combobox', { name: 'درج پاسخ آماده' }).selectOption({ label: title });
    await expect(agent.getByRole('textbox', { name: 'پیام' })).toHaveValue('[آزمایشی] لطفاً شماره‌ی سفارش را بفرستید تا پیگیری کنیم.');
    await agent.getByRole('button', { name: 'ارسال پاسخ' }).click();
    await expect(agent.locator('ol[aria-label="گفت‌وگوی تیکت"]').getByText('[آزمایشی] لطفاً شماره‌ی سفارش را بفرستید تا پیگیری کنیم.')).toBeVisible();

    // The performance report counts it.
    await agent.goto('/admin/support/report');
    await expect(agent.getByRole('heading', { name: 'گزارش عملکرد پشتیبانی', level: 1 })).toBeVisible();
    await expect(agent.getByRole('table', { name: 'عملکرد کارشناسان' }).getByText('کارشناس پشتیبانی آزمایشی')).toBeVisible();
    await expect(agent.getByRole('table', { name: 'تیکت‌ها بر اساس دسته' }).getByText(cat)).toBeVisible();

    // Clean up: retire the test category and canned answer; drop the hours.
    const cats = await (await agent.request.get('/api/admin/support/categories', { headers: ORIGIN })).json();
    const c = cats.items.find((x: { name: string }) => x.name === cat);
    await agent.request.put(`/api/admin/support/categories/${c.id}`, { data: { name: c.name, description: c.description, active: false }, headers: ORIGIN });
    const coach = await staff(browser, ACCOUNTS.coach);
    expect((await coach.request.get('/api/admin/support/report', { headers: ORIGIN })).status()).toBe(403);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  // Local only: an empty support desk, then a realistic month of tickets (dates moved back with psql).
  const db = process.env.DATABASE_URL;
  if (db) execFileSync('psql', [db, '-q', '-c', "delete from ticket_events; delete from ticket_messages; delete from support_tickets; delete from ticket_canned_responses; delete from support_settings; update ticket_categories set active = false where key is null;"]);
  const agent = await staff(browser, ACCOUNTS.supportAgent);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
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

  await shoot(agent, 'hours-unset', '/admin/support/hours', false);
  await shoot(agent, 'responses-empty', '/admin/support/responses', false);
  await shoot(agent, 'report-empty', '/admin/support/report', false);

  // Hours: Saturday–Wednesday 8–16, Thursday 8–12, Nowruz holidays.
  await putHours(agent, {
    days: { ...week(true), thu: { open: true, from: '08:00', to: '12:00' }, fri: { open: false, from: '08:00', to: '12:00' } },
    holidays: [{ date: '2027-03-21', label: '[آزمایشی] نوروز' }, { date: '2027-03-22', label: '[آزمایشی] نوروز' }],
    notice: '[آزمایشی] پاسخ تیکت‌های فوری در اولین ساعت کاری داده می‌شود.',
  });
  const cats = (await (await agent.request.get('/api/admin/support/categories', { headers: ORIGIN })).json()).items as { id: string; name: string }[];
  const cat = (name: string) => cats.find((c) => c.name === name)!.id;
  const canned = [
    { title: '[آزمایشی] درخواست شماره‌ی سفارش', body: '[آزمایشی] سلام، برای پیگیری لطفاً شماره‌ی سفارش و تصویر صفحه‌ی پرداخت را بفرستید.', categoryId: cat('مالی و پرداخت') },
    { title: '[آزمایشی] افزودن عضو تیم', body: '[آزمایشی] مالک حساب از «پروفایل شرکت › اعضای تیم» عضو تازه را با شماره‌ی موبایل اضافه می‌کند.', categoryId: cat('دسترسی به حساب') },
    { title: '[آزمایشی] پاک کردن حافظه‌ی مرورگر', body: '[آزمایشی] لطفاً یک بار صفحه را با Ctrl+F5 دوباره باز کنید و اگر مشکل ماند، نام مرورگر را بنویسید.', categoryId: cat('مشکل فنی') },
    { title: '[آزمایشی] پایان پیگیری', body: '[آزمایشی] خوشحالیم که مشکل حل شد. اگر سؤال دیگری داشتید تیکت تازه ثبت کنید.', categoryId: '' },
  ];
  for (const c of canned) expect((await agent.request.post('/api/admin/support/responses', { data: c, headers: ORIGIN })).status()).toBe(201);

  // Tickets from two companies over the month; answered, closed and rated.
  const companies = [await staff(browser, ACCOUNTS.companyL3), await staff(browser, ACCOUNTS.companyL2)];
  const subjects = [
    ['مالی و پرداخت', '[آزمایشی] فاکتور نهایی صادر نشد'],
    ['دسترسی به حساب', '[آزمایشی] پیامک ورود عضو تازه نمی‌رسد'],
    ['مشکل فنی', '[آزمایشی] ویدئوی درس پخش نمی‌شود'],
    ['استفاده از سامانه', '[آزمایشی] گزارش دوره‌ای را کجا بفرستیم؟'],
    ['مالی و پرداخت', '[آزمایشی] کد تخفیف اعمال نشد'],
    ['مشکل فنی', '[آزمایشی] بارگذاری فایل خطا می‌دهد'],
    ['سایر موارد', '[آزمایشی] زمان کلاس بعدی'],
    ['استفاده از سامانه', '[آزمایشی] تقویم جلسه‌ها را کجا ببینیم؟'],
    ['دسترسی به حساب', '[آزمایشی] تغییر شماره‌ی موبایل رابط'],
    ['مالی و پرداخت', '[آزمایشی] استرداد مبلغ دوره'],
  ];
  const ids: string[] = [];
  for (const [i, [c, s]] of subjects.entries()) {
    const page = companies[i % 2]!;
    const r = await page.request.post('/api/workspace/company/support', { data: { categoryId: cat(c!), subject: s, body: `${s} — [آزمایشی] شرح کوتاه برای نمونه.` }, headers: ORIGIN });
    expect(r.status(), await r.text()).toBe(201);
    const id = (await r.json()).id as string;
    ids.push(id);
    if (i % 5 === 4) continue; // some stay unanswered
    await agent.request.post(`/api/admin/support/tickets/${id}/messages`, { data: { body: '[آزمایشی] بررسی شد؛ پاسخ کامل در ادامه.' }, headers: ORIGIN });
    if (i % 3 === 0) {
      const v = await (await page.request.get(`/api/workspace/company/support/${id}`, { headers: ORIGIN })).json();
      await page.request.post(`/api/workspace/company/support/${id}/close`, { data: { version: v.version }, headers: ORIGIN });
      await page.request.post(`/api/workspace/company/support/${id}/rating`, { data: { rating: [5, 4, 5, 3][i % 4], comment: '' }, headers: ORIGIN });
    }
  }
  const urgent = ids[2]!;
  const uv = await (await agent.request.get(`/api/admin/support/tickets/${urgent}`, { headers: ORIGIN })).json();
  await agent.request.put(`/api/admin/support/tickets/${urgent}`, { data: { priority: 'urgent', version: uv.version }, headers: ORIGIN });
  if (db) {
    // Spread over three weeks; first answers 20 minutes to 6 hours after filing, closings a day later.
    const list = ids.map((x) => `'${x}'`).join(',');
    execFileSync('psql', [db, '-q', '-c', `with t as (select id, (row_number() over (order by seq))::int as n from support_tickets where id in (${list}))
      update support_tickets s set "createdAt" = s."createdAt" - (t.n * interval '2 days' + interval '7 hours'),
        "firstResponseAt" = case when s."firstResponseAt" is null then null else s."createdAt" - (t.n * interval '2 days' + interval '7 hours') + ((t.n % 5) * interval '75 minutes' + interval '20 minutes') end,
        "resolvedAt" = case when s."resolvedAt" is null then null else s."createdAt" - (t.n * interval '2 days') + interval '20 hours' end,
        "ratedAt" = case when s."ratedAt" is null then null else s."createdAt" - (t.n * interval '2 days') + interval '21 hours' end,
        "lastActivityAt" = s."createdAt" - (t.n * interval '2 days')
      from t where s.id = t.id;
      update ticket_events e set "createdAt" = s."resolvedAt" from support_tickets s where e."ticketId" = s.id and e.kind = 'closed' and s.id in (${list});
      update ticket_events e set "createdAt" = s."createdAt" from support_tickets s where e."ticketId" = s.id and e.kind = 'created' and s.id in (${list});
      update ticket_messages m set "createdAt" = coalesce(case when m."fromStaff" then s."firstResponseAt" end, s."createdAt") from support_tickets s where m."ticketId" = s.id and s.id in (${list});`]);
  }

  await shoot(agent, 'report', '/admin/support/report', true);
  await shoot(agent, 'responses', '/admin/support/responses', true);
  await shoot(agent, 'categories', '/admin/support/categories', true);
  await shoot(agent, 'hours', '/admin/support/hours', true);
  await shoot(admin, 'report-super-admin', '/admin/support/report?from=2026-03-21', false);
  await shoot(companies[0]!, 'company-support-hours', '/workspace/support', false);
  await shoot(companies[0]!, 'company-new-hours', '/workspace/support/new', false);

  // The reply box with the canned picker open on a finance ticket.
  await agent.goto(`/admin/support/${ids[4]}`);
  await agent.getByRole('combobox', { name: 'درج پاسخ آماده' }).selectOption({ label: '[آزمایشی] درخواست شماره‌ی سفارش' });
  await agent.waitForTimeout(300);
  await agent.screenshot({ path: `${OUT}/ticket-canned--desktop-light.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
  await agent.goto('/admin/support/categories');
  await agent.getByRole('button', { name: 'دسته‌ی تازه' }).click();
  await agent.waitForTimeout(300);
  await agent.screenshot({ path: `${OUT}/category-dialog--desktop-light.jpg`, type: 'jpeg', quality: 80 });
});
