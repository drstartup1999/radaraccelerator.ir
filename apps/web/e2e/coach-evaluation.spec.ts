import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { ACCOUNTS, signIn } from './helpers';
import { ORIGIN, submittedCompany } from './company-helpers';

/** Checkpoint 5.2: coach evaluation (CV review, initial interview) and follow-up requests → docs/reviews/5.2/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/5.2');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];
const esc = (s: string) => s.replace(/[[\]()]/g, '\\$&');

async function coachPage(browser: Browser, mobile: string = ACCOUNTS.coach): Promise<Page> {
  const page = await browser.newPage();
  await signIn(page, mobile);
  return page;
}

/** Opens the company from the coach's admission queue and starts the current stage. */
async function startFromQueue(coach: Page, name: string) {
  await coach.goto(`/coach/admission?q=${encodeURIComponent(name)}`);
  await coach.getByRole('button', { name: new RegExp(`^(ارزیابی|ادامه) ${esc(name)}$`) }).first().click();
  await expect(coach).toHaveURL(/\/coach\/admission\/evaluations\//);
}

async function scoreCv(coach: Page, scores: [number, number, number], comment: string) {
  for (const [id, v] of [['cvexp', scores[0]], ['cvexport', scores[1]], ['cvdocs', scores[2]]] as const) {
    await coach.getByRole('radiogroup', { name: new RegExp(esc({ cvexp: 'سابقه و تجربه‌ی تیم', cvexport: 'آمادگی صادراتی محصول', cvdocs: 'کامل بودن مدارک' }[id])) }).getByRole('radio', { name: String(v).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]!) }).check();
  }
  await coach.locator('#ev-comment').fill(comment);
  await expect(coach.getByRole('status').filter({ hasText: /^ذخیره شد/ })).toBeVisible({ timeout: 10_000 });
}

async function submit(coach: Page) {
  await coach.getByRole('button', { name: 'ثبت نهایی ارزیابی' }).click();
  await coach.getByRole('dialog').getByRole('button', { name: 'ثبت نهایی' }).click();
  await expect(coach.getByText('ثبت شد', { exact: true })).toBeVisible();
}

test.describe('coach evaluation', () => {
  test('a coach reviews a CV, the applicant moves on, and the company sees only the stage', async ({ browser }) => {
    const name = `[آزمایشی] شرکت تازه، ارزیابی ${Date.now() % 100000}`;
    const company = (await submittedCompany(browser, name, true))!;
    const coach = await coachPage(browser);
    await startFromQueue(coach, name);
    await expect(coach.getByRole('heading', { level: 1, name: 'بررسی رزومه' })).toBeVisible();
    await expect(coach.getByRole('heading', { name: 'درخواست متقاضی' })).toBeVisible();

    // Incomplete submission is blocked with messages next to the criteria.
    await coach.getByRole('button', { name: 'ثبت نهایی ارزیابی' }).click();
    await expect(coach.getByText(/^به این (پرسش|معیار)/).first()).toBeVisible();
    await expect(coach.getByRole('dialog')).toBeHidden();

    await scoreCv(coach, [5, 4, 3], '[آزمایشی] تیم باتجربه است و محصول برای بازار همسایه آماده است.');
    await expect(coach.getByText('با امتیاز فعلی، متقاضی به مرحله‌ی بعد می‌رود.')).toBeVisible();
    await submit(coach);
    await expect(coach.getByText('ارزیابی ثبت شد و متقاضی به مرحله‌ی بعد رفت')).toBeVisible();
    await expect(coach.locator('#ev-comment')).toContainText('تیم باتجربه');

    // The company overview shows the result and the next stage.
    await coach.getByRole('link', { name }).first().click();
    const panel = coach.locator('#admission');
    await expect(panel.getByText('امتیاز ۴٫۲ از ۵')).toBeVisible();
    await expect(panel.getByRole('button', { name: 'شروع مصاحبه‌ی اولیه' })).toBeVisible();

    // The company: stage names only.
    await company.goto('/workspace/company/application');
    await expect(company.getByRole('listitem').filter({ hasText: 'بررسی رزومه' }).getByText('انجام شد')).toBeVisible();
    await expect(company.getByRole('listitem').filter({ hasText: 'مصاحبه‌ی اولیه' }).getByText('در حال بررسی')).toBeVisible();
    await expect(company.getByText('۴٫۲')).toHaveCount(0);
    await expect(company.getByText('تیم باتجربه')).toHaveCount(0);
  });

  test('a follow-up request reaches the company, which answers; the coach marks it complete', async ({ browser }) => {
    const name = `[آزمایشی] شرکت تازه، تکمیلی ${Date.now() % 100000}`;
    const company = (await submittedCompany(browser, name, true))!;
    const coach = await coachPage(browser);
    await coach.goto(`/coach/admission?filter=all&q=${encodeURIComponent(name)}`);
    await coach.getByRole('link', { name }).first().click();
    await coach.locator('#info-request').fill('[آزمایشی] لطفاً کارت بازرگانی معتبر را در بخش مدارک بارگذاری کنید.');
    await coach.getByRole('button', { name: 'فرستادن برای شرکت' }).click();
    await expect(coach.locator('#admission').getByText('منتظر پاسخ شرکت')).toBeVisible();

    await company.goto('/workspace');
    await expect(company.getByText('به درخواست تکمیلی پاسخ دهید')).toBeVisible();
    await company.getByRole('link', { name: 'دیدن و پاسخ دادن' }).click();
    await expect(company.getByText('کارت بازرگانی معتبر')).toBeVisible();
    await company.getByRole('textbox', { name: 'پاسخ شما' }).fill('[آزمایشی] بارگذاری شد.');
    await company.getByRole('button', { name: 'فرستادن پاسخ' }).click();
    await expect(company.getByText('پاسخ داده شد', { exact: true })).toBeVisible();

    await coach.reload();
    const panel = coach.locator('#admission');
    await expect(panel.getByText('[آزمایشی] بارگذاری شد.')).toBeVisible();
    await panel.getByRole('button', { name: 'تکمیل شد' }).click();
    await expect(panel.getByText('تکمیل شد', { exact: true })).toBeVisible();
  });

  test('a score under the cut-off holds the applicant; another coach cannot see the queue item', async ({ browser }) => {
    const name = `[آزمایشی] شرکت تازه، حد نصاب ${Date.now() % 100000}`;
    await submittedCompany(browser, name);
    const coach = await coachPage(browser);
    await startFromQueue(coach, name);
    await scoreCv(coach, [1, 2, 3], '[آزمایشی] سابقه‌ی صادراتی و مدارک کافی نیست.');
    await expect(coach.getByText(/زیر حد نصاب می‌ماند/)).toBeVisible();
    await submit(coach);
    await expect(coach.getByText('زیر حد نصاب؛ پرونده منتظر تصمیم مدیر است')).toBeVisible();
    await coach.goto(`/coach/admission?filter=held&q=${encodeURIComponent(name)}`);
    await expect(coach.getByRole('table', { name: 'متقاضیان' }).getByText(/زیر حد نصاب/)).toBeVisible();
    const other = await coachPage(browser, ACCOUNTS.coachMentor);
    await other.goto(`/coach/admission?filter=all&q=${encodeURIComponent(name)}`);
    await expect(other.getByText(/متقاضی‌ای با این مشخصات نیست|کاری در صف/)).toBeVisible();
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(600_000);
  const coach = await coachPage(browser);
  // Queue: two waiting applicants, one under review, one held.
  for (const n of ['[آزمایشی] شرکت تازه، صنایع غذایی نمونه', '[آزمایشی] شرکت تازه، فرش دستباف نمونه']) await submittedCompany(browser, n);
  const company = (await submittedCompany(browser, '[آزمایشی] شرکت تازه، زعفران نمونه', true))!;
  await startFromQueue(coach, '[آزمایشی] شرکت تازه، زعفران نمونه');
  await scoreCv(coach, [5, 4, 4], '[آزمایشی] تیم سه نفره با سابقه‌ی فروش داخلی خوب؛ بسته‌بندی صادراتی آماده است. در مصاحبه درباره‌ی بازار هدف بپرسیم.');
  await submit(coach);
  const doneUrl = coach.url();
  const overview = (await coach.getByRole('link', { name: '[آزمایشی] شرکت تازه، زعفران نمونه' }).first().getAttribute('href'))!;
  const companyId = overview.split('/').pop()!;
  const view = await coach.request.get(`/api/coach/companies/${companyId}`, { headers: ORIGIN });
  const appId = (await view.json()).admission.applicationId as string;
  const r = await coach.request.post(`/api/coach/admission/applications/${appId}/requests`, { data: { body: '[آزمایشی] لطفاً گواهی استاندارد بسته‌بندی را در بخش مدارک بارگذاری کنید.' }, headers: ORIGIN });
  expect(r.status()).toBe(201);
  // An interview draft in progress.
  await coach.goto(overview);
  await coach.getByRole('button', { name: 'شروع مصاحبه‌ی اولیه' }).click();
  await expect(coach).toHaveURL(/evaluations/);
  const draftUrl = coach.url();
  await coach.getByRole('radiogroup', { name: /انسجام و تعهد تیم/ }).getByRole('radio', { name: '۴' }).check();
  await coach.locator('#ev-comment').fill('[آزمایشی] مدیرعامل و مسئول فروش در جلسه بودند؛ برنامه‌ی ورود به بازار عراق روشن است.');
  await expect(coach.getByRole('status').filter({ hasText: /^ذخیره شد/ })).toBeVisible({ timeout: 10_000 });
  await submittedCompany(browser, '[آزمایشی] شرکت تازه، حد نصاب نمونه');
  await startFromQueue(coach, '[آزمایشی] شرکت تازه، حد نصاب نمونه');
  await scoreCv(coach, [2, 2, 3], '[آزمایشی] تجربه‌ی صادراتی ندارند و مدارک ناقص است.');
  await submit(coach);

  const shots: { name: string; page: Page; url: string; all?: boolean }[] = [
    { name: 'admission-queue', page: coach, url: '/coach/admission', all: true },
    { name: 'admission-all', page: coach, url: '/coach/admission?filter=all' },
    { name: 'admission-held', page: coach, url: '/coach/admission?filter=held' },
    { name: 'evaluation-draft', page: coach, url: draftUrl, all: true },
    { name: 'evaluation-submitted', page: coach, url: doneUrl, all: true },
    { name: 'company-admission', page: coach, url: overview, all: true },
    { name: 'company-application', page: company, url: '/workspace/company/application', all: true },
    { name: 'company-dashboard', page: company, url: '/workspace/company' },
  ];
  const pages = [coach, company];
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
        await s.page.evaluate(() => window.scrollTo(0, 0));
        await s.page.waitForTimeout(350);
        const overflow = await s.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${s.name} ${vp.name} has horizontal overflow`).toBeLessThanOrEqual(0);
        await s.page.screenshot({ path: `${OUT}/${s.name}--${vp.name}-${theme}.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
      }
    }
  }
  for (const p of pages) await p.request.patch('/api/me/preferences', { data: { theme: 'light' }, headers: ORIGIN });
});
