import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { ACCOUNTS, signIn } from './helpers';
import { ORIGIN, submittedCompany } from './company-helpers';

/** Checkpoint 5.4: Strategic Council independent evaluations and the automatic result → docs/reviews/5.4/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/5.4');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];
const SECOND_MEMBER = '09000000015';
const esc = (s: string) => s.replace(/[[\]()]/g, '\\$&');
const fa = (v: number) => String(v).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]!);

async function staff(browser: Browser, mobile: string): Promise<Page> {
  const page = await browser.newPage();
  await signIn(page, mobile);
  return page;
}

/** Start, save and submit one evaluation through the API of a workspace. */
async function apiEvaluate(page: Page, start: string, base: string, stage: string, answers: Record<string, number>, comment: string) {
  const { id } = await (await page.request.post(start, { data: { stage }, headers: ORIGIN })).json();
  const ev = await (await page.request.get(`${base}/${id}`, { headers: ORIGIN })).json();
  const saved = await (await page.request.put(`${base}/${id}`, { data: { answers, comment, expectedUpdatedAt: ev.updatedAt }, headers: ORIGIN })).json();
  expect((await page.request.post(`${base}/${id}/submit`, { data: { expectedUpdatedAt: saved.updatedAt }, headers: ORIGIN })).status()).toBe(201);
}

/** Every stage before the council, done by the coach, the evaluator and the mentor. */
async function toCouncil(browser: Browser, name: string, roles: { coach: Page; evaluator: Page; mentor: Page }) {
  const list = await (await roles.coach.request.get(`/api/coach/admission?filter=all&q=${encodeURIComponent(name)}`, { headers: ORIGIN })).json();
  const row = list.rows[0] as { applicationId: string; company: { id: string } };
  const a = row.applicationId;
  await apiEvaluate(roles.coach, `/api/coach/admission/applications/${a}/evaluations`, '/api/coach/admission/evaluations', 'cv_review', { cvexp: 4, cvexport: 5, cvdocs: 4 }, '[آزمایشی] تیم و مدارک کامل است.');
  await apiEvaluate(roles.coach, `/api/coach/admission/applications/${a}/evaluations`, '/api/coach/admission/evaluations', 'initial_interview', { ivteam: 5, ivplan: 4 }, '[آزمایشی] برنامه‌ی ورود به بازار عراق روشن است.');
  await apiEvaluate(roles.evaluator, `/api/mentor/evaluations/applications/${a}`, '/api/mentor/evaluations', 'language', { lgspeak: 4, lgwrite: 4 }, '[آزمایشی] مکالمه و مکاتبه‌ی تجاری خوب است.');
  await apiEvaluate(roles.mentor, `/api/mentor/evaluations/applications/${a}`, '/api/mentor/evaluations', 'business_knowledge', { bkmarket: 4, bkmodel: 3, bkrules: 4 }, '[آزمایشی] قیمت‌گذاری صادراتی را باید دقیق‌تر کنند.');
  return { applicationId: a, companyId: row.company.id };
}

async function rate(page: Page, scores: Record<string, number>, comment: string) {
  for (const [label, v] of Object.entries(scores)) await page.getByRole('radiogroup', { name: new RegExp(esc(label)) }).getByRole('radio', { name: fa(v) }).check();
  await page.locator('#ev-comment').fill(comment);
  await expect(page.getByRole('status').filter({ hasText: /^ذخیره شد/ })).toBeVisible({ timeout: 10_000 });
}

async function evaluateFromFile(page: Page, applicationId: string, name: string, scores: Record<string, number>, comment: string) {
  await page.goto(`/council/admission/${applicationId}`);
  await page.getByRole('button', { name: new RegExp(`^(ارزیابی|ادامه‌ی ارزیابی) ${esc(name)}$`) }).click();
  await expect(page).toHaveURL(/\/council\/admission\/evaluations\//);
  await rate(page, scores, comment);
  await page.getByRole('button', { name: 'ثبت نهایی ارزیابی' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'ثبت نهایی' }).click();
  await expect(page.getByText('ارزیابی شما ثبت شد')).toBeVisible();
}

const HIGH = { 'توان و تعهد تیم': 5, 'آمادگی محصول برای صادرات': 4, 'شناخت بازار هدف': 4, 'تناسب با برنامه': 3 };
const LOW = { 'توان و تعهد تیم': 4, 'آمادگی محصول برای صادرات': 3, 'شناخت بازار هدف': 3, 'تناسب با برنامه': 3 };

test.describe('council evaluation', () => {
  test('two members evaluate independently and the averaged score gives a conditional admission', async ({ browser }) => {
    const name = `[آزمایشی] شرکت تازه، شورا ${Date.now() % 100000}`;
    const company = (await submittedCompany(browser, name, true))!;
    const roles = { coach: await staff(browser, ACCOUNTS.coach), evaluator: await staff(browser, ACCOUNTS.evaluator), mentor: await staff(browser, ACCOUNTS.mentor) };
    const first = await staff(browser, ACCOUNTS.council);
    await first.goto(`/council/admission?q=${encodeURIComponent(name)}`);
    await expect(first.getByText('پرونده‌ای با این مشخصات نیست')).toBeVisible();
    const { applicationId, companyId } = await toCouncil(browser, name, roles);

    await first.goto('/council');
    await expect(first.getByRole('heading', { name: 'متقاضیان منتظر ارزیابی شما' })).toBeVisible();
    await first.goto(`/council/admission/${applicationId}`);
    await expect(first.getByRole('heading', { name: 'نتیجه‌ی مراحل قبلی' })).toBeVisible();
    await expect(first.getByText('[آزمایشی] قیمت‌گذاری صادراتی را باید دقیق‌تر کنند.')).toBeVisible();
    await evaluateFromFile(first, applicationId, name, HIGH, '[آزمایشی] تیم قوی و محصول آماده است.');

    // Before the other member submits: no scores, no result.
    await first.goto(`/council/admission/${applicationId}`);
    await expect(first.getByText('۱ از ۲ عضو ثبت کرده‌اند.', { exact: false })).toBeVisible();
    await expect(first.getByRole('heading', { name: 'نتیجه‌ی شورا' })).toHaveCount(0);

    const second = await staff(browser, SECOND_MEMBER);
    await evaluateFromFile(second, applicationId, name, LOW, '[آزمایشی] بازار هدف هنوز روشن نیست.');
    await second.goto(`/council/admission/${applicationId}`);
    const result = second.locator('#result');
    await expect(result.getByText('۳٫۷۵')).toBeVisible();
    await expect(result.getByText('پذیرش مشروط').first()).toBeVisible();
    await expect(second.getByText('۴٫۱۷')).toBeVisible();

    // The coach sees the outcome; the company still sees the council stage under way.
    await roles.coach.goto(`/coach/companies/${companyId}`);
    await expect(roles.coach.locator('#admission').getByText('پذیرش مشروط')).toBeVisible();
    await company.goto('/workspace/company/application');
    await expect(company.getByRole('listitem').filter({ hasText: 'مصاحبه‌ی شورای راهبردی' }).getByText('در حال بررسی')).toBeVisible();
    await expect(company.getByText('پذیرش مشروط')).toHaveCount(0);
    await expect(company.getByText('۳٫۷۵')).toHaveCount(0);
  });

  test('a coach or a mentor cannot open the council workspace', async ({ browser }) => {
    const coach = await staff(browser, ACCOUNTS.coach);
    expect((await coach.request.get('/api/council/admission', { headers: ORIGIN })).status()).toBe(403);
    const mentor = await staff(browser, ACCOUNTS.mentor);
    expect((await mentor.request.get('/api/council/dashboard', { headers: ORIGIN })).status()).toBe(403);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(600_000);
  const roles = { coach: await staff(browser, ACCOUNTS.coach), evaluator: await staff(browser, ACCOUNTS.evaluator), mentor: await staff(browser, ACCOUNTS.mentor) };
  const first = await staff(browser, ACCOUNTS.council);
  const second = await staff(browser, SECOND_MEMBER);
  const names = ['[آزمایشی] شرکت تازه، زعفران نمونه', '[آزمایشی] شرکت تازه، صنایع غذایی نمونه', '[آزمایشی] شرکت تازه، فرش دستباف نمونه', '[آزمایشی] شرکت تازه، سنگ ساختمانی نمونه'];
  const ids: { applicationId: string; companyId: string }[] = [];
  for (const n of names) {
    await submittedCompany(browser, n);
    ids.push(await toCouncil(browser, n, roles));
  }
  // 0: decided (conditional); 1: decided (accepted); 2: first submitted, waiting for the second; 3: untouched.
  const council = (p: Page, a: string, ans: Record<string, number>, c: string) => apiEvaluate(p, `/api/council/admission/applications/${a}/evaluation`, '/api/council/admission/evaluations', 'council', ans, c);
  await council(first, ids[0]!.applicationId, { ccteam: 5, ccproduct: 4, ccmarket: 4, ccfit: 3 }, '[آزمایشی] تیم قوی است؛ گواهی استاندارد بسته‌بندی را پیش از شروع بگیرند.');
  await council(second, ids[0]!.applicationId, { ccteam: 4, ccproduct: 3, ccmarket: 3, ccfit: 3 }, '[آزمایشی] بازار هدف هنوز روشن نیست؛ با شرط بپذیریم.');
  await council(first, ids[1]!.applicationId, { ccteam: 5, ccproduct: 5, ccmarket: 4, ccfit: 4 }, '[آزمایشی] آماده‌ترین تیم این دوره.');
  await council(second, ids[1]!.applicationId, { ccteam: 4, ccproduct: 5, ccmarket: 4, ccfit: 5 }, '[آزمایشی] محصول و تیم هر دو آماده‌اند.');
  await council(second, ids[2]!.applicationId, { ccteam: 4, ccproduct: 4, ccmarket: 3, ccfit: 4 }, '[آزمایشی] خوب است؛ منتظر نظر بقیه.');
  // A draft by the first member on the third applicant.
  await first.goto(`/council/admission/${ids[2]!.applicationId}`);
  await first.getByRole('button', { name: /^ارزیابی / }).click();
  await expect(first).toHaveURL(/evaluations/);
  await rate(first, { 'توان و تعهد تیم': 4, 'آمادگی محصول برای صادرات': 5 }, '[آزمایشی] در مصاحبه‌ی نهایی نمونه‌ی محصول و قرارداد نماینده‌ی عراق را نشان دادند.');
  const draftUrl = first.url();

  const shots: { name: string; page: Page; url: string; all?: boolean }[] = [
    { name: 'council-dashboard', page: first, url: '/council', all: true },
    { name: 'council-queue', page: first, url: '/council/admission', all: true },
    { name: 'council-decided', page: first, url: '/council/admission?filter=decided' },
    { name: 'applicant-file', page: first, url: `/council/admission/${ids[3]!.applicationId}`, all: true },
    { name: 'council-evaluation-draft', page: first, url: draftUrl, all: true },
    { name: 'applicant-result', page: first, url: `/council/admission/${ids[0]!.applicationId}`, all: true },
    { name: 'coach-council-result', page: roles.coach, url: `/coach/companies/${ids[0]!.companyId}` },
  ];
  const pages = [first, roles.coach];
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
