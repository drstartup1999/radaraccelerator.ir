import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { ACCOUNTS, signIn } from './helpers';
import { answerAll, fillProfile, ORIGIN, PDF, register, saved, startDraft } from './company-helpers';

/** Checkpoint 5.1: coach dashboard, companies and company overview → docs/reviews/5.1/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/5.1');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

/** A fresh company that has submitted its application with a file, plus a general document. */
async function submittedCompany(browser: Browser, name: string) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await register(page, name);
  await fillProfile(ctx.request);
  const doc = await ctx.request.post(`/api/workspace/company/documents?name=${encodeURIComponent('[آزمایشی] کارت بازرگانی.pdf')}`, { data: PDF, headers: { ...ORIGIN, 'content-type': 'application/octet-stream' } });
  expect(doc.status()).toBe(201);
  await startDraft(page);
  await answerAll(page);
  await saved(page);
  await page.getByRole('button', { name: 'بازبینی و ارسال' }).last().click();
  await page.getByRole('button', { name: 'ارسال درخواست' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'ارسال درخواست' }).click();
  await expect(page.getByRole('heading', { name: 'درخواست شما ارسال شد' })).toBeVisible();
  await ctx.close();
}

async function coachPage(browser: Browser, mobile: string = ACCOUNTS.coach): Promise<Page> {
  const page = await browser.newPage();
  await signIn(page, mobile);
  return page;
}

test.describe('coach workspace', () => {
  test('a coach finds a new applicant, reads its application and documents, and keeps internal notes', async ({ browser }) => {
    const name = `[آزمایشی] شرکت تازه، کوچ ${Date.now() % 100000}`;
    await submittedCompany(browser, name);
    const page = await coachPage(browser);

    await page.goto('/coach');
    await expect(page.getByRole('heading', { name: 'درخواست‌های تازه' })).toBeVisible();
    await page.getByRole('link', { name: new RegExp(name.replace(/[[\]]/g, '\\$&')) }).first().click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'درخواست پذیرش' })).toBeVisible();
    await expect(page.getByText('[آزمایشی] می‌خواهیم صادرات را از بازار همسایه شروع کنیم.')).toBeVisible();

    // Documents: the application's file and the general document, read-only, downloadable.
    const docs = page.getByRole('heading', { name: 'مدارک' }).locator('xpath=ancestor::div[contains(@class,"rounded")][1]');
    await expect(page.getByRole('link', { name: '[آزمایشی] کارت بازرگانی.pdf', exact: true })).toBeVisible();
    await expect(docs.getByRole('button', { name: /حذف/ })).toHaveCount(0);
    const href = await page.getByRole('link', { name: '[آزمایشی] کارت بازرگانی.pdf', exact: true }).getAttribute('href');
    const dl = await page.context().request.get(href!);
    expect(dl.status()).toBe(200);
    expect(dl.headers()['content-type']).toBe('application/pdf');

    await page.locator('#company-note').fill('[آزمایشی] بعد از مصاحبه کارت بازرگانی را بررسی کنیم.');
    await page.getByRole('button', { name: 'ثبت یادداشت' }).click();
    const note = page.getByRole('list', { name: 'یادداشت‌های داخلی' }).getByRole('listitem').first();
    await expect(note).toContainText('بعد از مصاحبه');
    await note.getByRole('button', { name: 'حذف یادداشت' }).click();
    await expect(page.getByText('هنوز یادداشتی برای این شرکت ثبت نشده است.')).toBeVisible();
  });

  test('the companies list filters by status, search and "my companies"', async ({ browser }) => {
    const page = await coachPage(browser);
    await page.goto('/coach/companies');
    await expect(page.getByRole('heading', { name: 'شرکت‌ها و پروفایل‌ها' })).toBeVisible();
    await page.getByRole('button', { name: /^شرکت‌کننده‌ی فعال/ }).click();
    await expect(page).toHaveURL(/status=active/);
    await expect(page.getByRole('table', { name: 'شرکت‌ها' }).getByText('شرکت‌کننده', { exact: true }).first()).toBeVisible();
    await page.getByRole('checkbox', { name: 'فقط شرکت‌های من' }).check();
    await expect(page).toHaveURL(/mine=1/);
    await page.getByRole('searchbox', { name: 'جست‌وجوی شرکت' }).fill('نامی که وجود ندارد');
    await expect(page.getByText('شرکتی با این مشخصات پیدا نشد')).toBeVisible();
  });

  test('quick notes are added, edited and deleted on the dashboard', async ({ browser }) => {
    const page = await coachPage(browser);
    await page.goto('/coach');
    const text = `[آزمایشی] یادداشت سریع ${Date.now() % 100000}`;
    await page.locator('#quick-note').fill(text);
    await page.getByRole('button', { name: 'افزودن' }).click();
    const item = page.getByRole('list', { name: 'یادداشت‌ها' }).getByRole('listitem').filter({ hasText: text });
    await expect(item).toBeVisible();
    await item.getByRole('button', { name: 'ویرایش یادداشت' }).click();
    await page.getByRole('textbox', { name: 'ویرایش یادداشت' }).fill(`${text} (ویرایش)`);
    await page.getByRole('button', { name: 'ذخیره' }).click();
    const edited = page.getByRole('list', { name: 'یادداشت‌ها' }).getByRole('listitem').filter({ hasText: '(ویرایش)' });
    await expect(edited).toBeVisible();
    await page.reload();
    await expect(edited).toBeVisible();
    await edited.getByRole('button', { name: 'حذف یادداشت' }).click();
    await expect(edited).toHaveCount(0);
  });

  test('a coach of another program cannot open the company; companies cannot open coach pages', async ({ browser }) => {
    const name = `[آزمایشی] شرکت تازه، دسترسی ${Date.now() % 100000}`;
    await submittedCompany(browser, name);
    const page = await coachPage(browser);
    await page.goto(`/coach/companies?q=${encodeURIComponent(name)}`);
    const href = await page.getByRole('table', { name: 'شرکت‌ها' }).getByRole('link', { name }).getAttribute('href');
    // The other test coach coaches only the main program, not the open one this company applied to.
    const other = await coachPage(browser, ACCOUNTS.coachMentor);
    await other.goto(href!);
    await expect(other.getByRole('heading', { name: 'این صفحه پیدا نشد' })).toBeVisible();
    const company = await browser.newPage();
    await signIn(company, ACCOUNTS.companyL3);
    await company.goto('/coach/companies');
    await expect(company).not.toHaveURL(/\/coach\/companies$/);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(400_000);
  await submittedCompany(browser, '[آزمایشی] شرکت تازه، صنایع غذایی نمونه');
  const coach = await coachPage(browser);
  for (const body of ['[آزمایشی] تماس با تیم صنایع غذایی برای زمان مصاحبه', '[آزمایشی] جمع‌بندی رزومه‌ها تا آخر هفته']) {
    const r = await coach.request.post('/api/coach/notes', { data: { body }, headers: ORIGIN });
    expect(r.status()).toBe(201);
  }
  await coach.goto('/coach/companies?status=admission');
  const href = (await coach.getByRole('table', { name: 'شرکت‌ها' }).getByRole('link', { name: '[آزمایشی] شرکت تازه، صنایع غذایی نمونه' }).first().getAttribute('href'))!;
  const companyId = href.split('/').pop()!;
  const n = await coach.request.post(`/api/coach/companies/${companyId}/notes`, { data: { body: '[آزمایشی] تیم فروش خارجی ندارند؛ در مصاحبه‌ی اولیه بپرسیم برنامه‌شان چیست.' }, headers: ORIGIN });
  expect(n.status()).toBe(201);
  const fresh = await coachPage(browser, ACCOUNTS.coachMentor);

  const shots: { name: string; page: Page; url: string; all?: boolean; full?: boolean }[] = [
    { name: 'dashboard', page: coach, url: '/coach', all: true, full: true },
    { name: 'companies', page: coach, url: '/coach/companies', all: true, full: true },
    { name: 'companies-admission', page: coach, url: '/coach/companies?status=admission', full: true },
    { name: 'companies-empty', page: coach, url: '/coach/companies?q=%D9%86%D8%A7%D9%85%DB%8C', full: true },
    { name: 'company-overview', page: coach, url: href, all: true, full: true },
    { name: 'dashboard-other-coach', page: fresh, url: '/coach', full: true },
  ];
  const pages = [coach, fresh];
  for (const theme of ['light', 'dark'] as const) {
    for (const p of pages) {
      await p.request.patch('/api/me/preferences', { data: { theme }, headers: ORIGIN });
      await p.context().addCookies([{ name: 'radar_theme', value: theme, url: 'http://localhost:3000' }]);
    }
    for (const vp of VIEWPORTS) {
      for (const s of shots) {
        if (!s.all && !(theme === 'light' && (vp.name === 'desktop' || vp.name === 'mobile'))) continue;
        await s.page.setViewportSize({ width: vp.width, height: vp.height });
        await s.page.goto(s.url);
        await s.page.waitForLoadState('networkidle');
        await s.page.evaluate(() => document.fonts.ready);
        if (s.full) await s.page.evaluate(() => window.scrollTo(0, 0));
        await s.page.waitForTimeout(350);
        const overflow = await s.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${s.name} ${vp.name} has horizontal overflow`).toBeLessThanOrEqual(0);
        await s.page.screenshot({ path: `${OUT}/${s.name}--${vp.name}-${theme}.jpg`, fullPage: !!s.full, type: 'jpeg', quality: 80 });
      }
    }
  }
  for (const p of pages) await p.request.patch('/api/me/preferences', { data: { theme: 'light' }, headers: ORIGIN });
  await coach.request.get('/api/coach/dashboard', { headers: ORIGIN });
});
