import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { ACCOUNTS, signIn } from './helpers';
import { ORIGIN, submittedCompany } from './company-helpers';

/** Checkpoint 5.3: mentor and evaluator stages of admission (business knowledge, language) → docs/reviews/5.3/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/5.3');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];
const esc = (s: string) => s.replace(/[[\]()]/g, '\\$&');
const fa = (v: number) => String(v).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]!);

async function staff(browser: Browser, mobile: string): Promise<Page> {
  const page = await browser.newPage();
  await signIn(page, mobile);
  return page;
}

/** The coaches' two stages, done through the API, so the applicant reaches the language stage. */
async function pastCoaches(coach: Page, name: string): Promise<{ applicationId: string; companyId: string }> {
  const list = await (await coach.request.get(`/api/coach/admission?filter=all&q=${encodeURIComponent(name)}`, { headers: ORIGIN })).json();
  const row = list.rows[0] as { applicationId: string; company: { id: string } };
  const stages = [
    { stage: 'cv_review', answers: { cvexp: 4, cvexport: 4, cvdocs: 5 }, comment: '[آزمایشی] تیم و مدارک کامل است.' },
    { stage: 'initial_interview', answers: { ivteam: 4, ivplan: 5 }, comment: '[آزمایشی] برنامه‌ی صادراتی روشنی دارند.' },
  ];
  for (const s of stages) {
    const { id } = await (await coach.request.post(`/api/coach/admission/applications/${row.applicationId}/evaluations`, { data: { stage: s.stage }, headers: ORIGIN })).json();
    const ev = await (await coach.request.get(`/api/coach/admission/evaluations/${id}`, { headers: ORIGIN })).json();
    const saved = await (await coach.request.put(`/api/coach/admission/evaluations/${id}`, { data: { answers: s.answers, comment: s.comment, expectedUpdatedAt: ev.updatedAt }, headers: ORIGIN })).json();
    const done = await coach.request.post(`/api/coach/admission/evaluations/${id}/submit`, { data: { expectedUpdatedAt: saved.updatedAt }, headers: ORIGIN });
    expect(done.status()).toBe(201);
  }
  return { applicationId: row.applicationId, companyId: row.company.id };
}

async function rate(page: Page, scores: Record<string, number>, comment: string) {
  for (const [label, v] of Object.entries(scores)) {
    await page.getByRole('radiogroup', { name: new RegExp(esc(label)) }).getByRole('radio', { name: fa(v) }).check();
  }
  await page.locator('#ev-comment').fill(comment);
  await expect(page.getByRole('status').filter({ hasText: /^ذخیره شد/ })).toBeVisible({ timeout: 10_000 });
}

async function submit(page: Page) {
  await page.getByRole('button', { name: 'ثبت نهایی ارزیابی' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'ثبت نهایی' }).click();
  await expect(page.getByText('ثبت شد', { exact: true })).toBeVisible();
}

async function startFromQueue(page: Page, name: string) {
  await page.goto(`/mentor/evaluations?q=${encodeURIComponent(name)}`);
  await page.getByRole('button', { name: new RegExp(`^(ارزیابی|ادامه) ${esc(name)}$`) }).first().click();
  await expect(page).toHaveURL(/\/mentor\/evaluations\/[0-9a-f-]{36}$/);
}

test.describe('mentor and evaluator evaluation', () => {
  test('the evaluator scores language, the mentor business knowledge; coaches see the results', async ({ browser }) => {
    const name = `[آزمایشی] شرکت تازه، منتور ${Date.now() % 100000}`;
    const company = (await submittedCompany(browser, name, true))!;
    const coach = await staff(browser, ACCOUNTS.coach);
    const evaluator = await staff(browser, ACCOUNTS.evaluator);
    const mentor = await staff(browser, ACCOUNTS.mentor);

    // Not theirs until the coaches are done.
    await evaluator.goto(`/mentor/evaluations?q=${encodeURIComponent(name)}`);
    await expect(evaluator.getByText('موردی با این مشخصات نیست')).toBeVisible();
    const { companyId } = await pastCoaches(coach, name);

    await evaluator.goto('/mentor');
    await expect(evaluator.getByRole('heading', { name: 'ارزیابی‌های در انتظار' })).toBeVisible();
    await startFromQueue(evaluator, name);
    await expect(evaluator.getByRole('heading', { level: 1, name: 'ارزیابی زبان' })).toBeVisible();
    await expect(evaluator.getByRole('heading', { name: 'مراحل قبلی' })).toBeVisible();
    await expect(evaluator.getByRole('heading', { name: 'درخواست متقاضی' })).toBeVisible();
    await rate(evaluator, { 'مکالمه‌ی تجاری': 5, 'مکاتبه‌ی تجاری': 2 }, '[آزمایشی] مکالمه‌ی روان؛ مکاتبه‌ی رسمی نیاز به تمرین دارد.');
    await submit(evaluator);
    await evaluator.goto('/mentor/evaluations?filter=done');
    await expect(evaluator.getByRole('table', { name: 'ارزیابی‌های ثبت‌شده' }).getByText('۴ از ۵').first()).toBeVisible();

    // Now the mentor's turn.
    await startFromQueue(mentor, name);
    await expect(mentor.getByRole('heading', { level: 1, name: 'ارزیابی دانش کسب‌وکار' })).toBeVisible();
    await rate(mentor, { 'شناخت بازار هدف': 4, 'مدل کسب‌وکار و قیمت‌گذاری': 3, 'آشنایی با مقررات صادرات': 5 }, '[آزمایشی] بازار هدف را خوب می‌شناسند؛ قیمت‌گذاری صادراتی هنوز روشن نیست.');
    await submit(mentor);
    await expect(mentor.getByText('ارزیابی ثبت شد و متقاضی به مرحله‌ی بعد رفت')).toBeVisible();

    // Coaches see both results read-only.
    await coach.goto(`/coach/companies/${companyId}`);
    const panel = coach.locator('#admission');
    await expect(panel.getByText('امتیاز ۴ از ۵')).toBeVisible();
    await expect(panel.getByText('امتیاز ۳٫۸ از ۵')).toBeVisible();

    // The company sees stage names only.
    await company.goto('/workspace/company/application');
    await expect(company.getByRole('listitem').filter({ hasText: 'ارزیابی دانش کسب‌وکار' }).getByText('انجام شد')).toBeVisible();
    await expect(company.getByText('۳٫۸')).toHaveCount(0);
    await expect(company.getByText('قیمت‌گذاری صادراتی')).toHaveCount(0);
  });

  test('a mentor of another program and a coach cannot reach the queue item', async ({ browser }) => {
    const name = `[آزمایشی] شرکت تازه، دسترسی ${Date.now() % 100000}`;
    await submittedCompany(browser, name);
    const coach = await staff(browser, ACCOUNTS.coach);
    await pastCoaches(coach, name);
    const other = await staff(browser, ACCOUNTS.coachMentor);
    await other.goto(`/mentor/evaluations?q=${encodeURIComponent(name)}`);
    await expect(other.getByText(/موردی با این مشخصات نیست/)).toBeVisible();
    const mentor = await staff(browser, ACCOUNTS.mentor);
    await mentor.goto(`/mentor/evaluations?q=${encodeURIComponent(name)}`);
    await expect(mentor.getByText(/موردی با این مشخصات نیست/)).toBeVisible();
    const res = await coach.request.get('/api/mentor/evaluations', { headers: ORIGIN });
    expect(res.status()).toBe(403);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(600_000);
  const coach = await staff(browser, ACCOUNTS.coach);
  const evaluator = await staff(browser, ACCOUNTS.evaluator);
  const mentor = await staff(browser, ACCOUNTS.mentor);
  const names = ['[آزمایشی] شرکت تازه، زعفران نمونه', '[آزمایشی] شرکت تازه، صنایع غذایی نمونه', '[آزمایشی] شرکت تازه، فرش دستباف نمونه', '[آزمایشی] شرکت تازه، سنگ ساختمانی نمونه'];
  const ids: { applicationId: string; companyId: string }[] = [];
  for (const n of names) {
    await submittedCompany(browser, n);
    ids.push(await pastCoaches(coach, n));
  }
  // Language: two done (one under the cut-off), one in progress, one waiting.
  await startFromQueue(evaluator, names[0]!);
  await rate(evaluator, { 'مکالمه‌ی تجاری': 5, 'مکاتبه‌ی تجاری': 4 }, '[آزمایشی] مکالمه‌ی تجاری به انگلیسی روان است؛ نامه‌ی پیشنهاد قیمت را درست نوشتند.');
  await submit(evaluator);
  const evDone = evaluator.url();
  await startFromQueue(evaluator, names[1]!);
  await rate(evaluator, { 'مکالمه‌ی تجاری': 4, 'مکاتبه‌ی تجاری': 3 }, '[آزمایشی] مکالمه خوب است؛ مکاتبه‌ی رسمی را باید تمرین کنند.');
  await submit(evaluator);
  await startFromQueue(evaluator, names[2]!);
  await rate(evaluator, { 'مکالمه‌ی تجاری': 2 }, '[آزمایشی] جلسه‌ی دوم لازم است.');
  const evDraft = evaluator.url();
  // Business knowledge: one draft by the mentor.
  await startFromQueue(mentor, names[0]!);
  await rate(mentor, { 'شناخت بازار هدف': 5, 'مدل کسب‌وکار و قیمت‌گذاری': 4 }, '[آزمایشی] بازار عراق و امارات را دقیق می‌شناسند؛ درباره‌ی مقررات گمرکی بپرسیم.');
  const mDraft = mentor.url();
  await startFromQueue(mentor, names[1]!);
  await rate(mentor, { 'شناخت بازار هدف': 4, 'مدل کسب‌وکار و قیمت‌گذاری': 4, 'آشنایی با مقررات صادرات': 3 }, '[آزمایشی] مدل فروش از طریق نماینده روشن است؛ قیمت‌گذاری را با هزینه‌ی حمل دوباره حساب کنند.');
  await submit(mentor);
  const mDone = mentor.url();

  const shots: { name: string; page: Page; url: string; all?: boolean }[] = [
    { name: 'mentor-dashboard', page: mentor, url: '/mentor', all: true },
    { name: 'mentor-queue', page: mentor, url: '/mentor/evaluations', all: true },
    { name: 'mentor-evaluation-draft', page: mentor, url: mDraft, all: true },
    { name: 'mentor-evaluation-submitted', page: mentor, url: mDone },
    { name: 'evaluator-dashboard', page: evaluator, url: '/mentor', all: true },
    { name: 'evaluator-queue', page: evaluator, url: '/mentor/evaluations' },
    { name: 'evaluator-done', page: evaluator, url: '/mentor/evaluations?filter=done', all: true },
    { name: 'evaluator-evaluation-draft', page: evaluator, url: evDraft },
    { name: 'evaluator-evaluation-submitted', page: evaluator, url: evDone, all: true },
    { name: 'coach-company-admission', page: coach, url: `/coach/companies/${ids[1]!.companyId}`, all: true },
  ];
  const pages = [coach, evaluator, mentor];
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
