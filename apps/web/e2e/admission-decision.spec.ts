import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { ACCOUNTS, signIn } from './helpers';
import { ORIGIN, PDF, submittedCompany } from './company-helpers';

/** Checkpoint 5.5: the admin's admission decision, the announcement and the conditional-admission conditions → docs/reviews/5.5/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/5.5');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];
const PROGRAM = '00000000-0000-4000-8000-000000000002';
const SECOND_MEMBER = '09000000015';
const APPLICANTS = `/admin/programs/${PROGRAM}/applicants`;

async function staff(browser: Browser, mobile: string): Promise<Page> {
  const page = await browser.newPage();
  await signIn(page, mobile);
  return page;
}

async function apiEvaluate(page: Page, start: string, base: string, stage: string, answers: Record<string, number>, comment: string) {
  const { id } = await (await page.request.post(start, { data: { stage }, headers: ORIGIN })).json();
  const ev = await (await page.request.get(`${base}/${id}`, { headers: ORIGIN })).json();
  const saved = await (await page.request.put(`${base}/${id}`, { data: { answers, comment, expectedUpdatedAt: ev.updatedAt }, headers: ORIGIN })).json();
  expect((await page.request.post(`${base}/${id}/submit`, { data: { expectedUpdatedAt: saved.updatedAt }, headers: ORIGIN })).status()).toBe(201);
}

type Roles = { coach: Page; evaluator: Page; mentor: Page; council: Page; second: Page };
type Ids = { applicationId: string; companyId: string };

async function find(coach: Page, name: string): Promise<Ids> {
  const list = await (await coach.request.get(`/api/coach/admission?filter=all&q=${encodeURIComponent(name)}`, { headers: ORIGIN })).json();
  const row = list.rows[0] as { applicationId: string; company: { id: string } };
  return { applicationId: row.applicationId, companyId: row.company.id };
}

const coachStage = (r: Roles, a: string, stage: string, answers: Record<string, number>, comment: string) =>
  apiEvaluate(r.coach, `/api/coach/admission/applications/${a}/evaluations`, '/api/coach/admission/evaluations', stage, answers, comment);
const councilEval = (p: Page, a: string, answers: Record<string, number>, comment: string) =>
  apiEvaluate(p, `/api/council/admission/applications/${a}/evaluation`, '/api/council/admission/evaluations', 'council', answers, comment);

/** Every stage before the council, with passing scores. */
async function toCouncil(r: Roles, ids: Ids) {
  const a = ids.applicationId;
  await coachStage(r, a, 'cv_review', { cvexp: 4, cvexport: 5, cvdocs: 4 }, '[آزمایشی] تیم و مدارک کامل است.');
  await coachStage(r, a, 'initial_interview', { ivteam: 5, ivplan: 4 }, '[آزمایشی] برنامه‌ی ورود به بازار عراق روشن است.');
  await apiEvaluate(r.evaluator, `/api/mentor/evaluations/applications/${a}`, '/api/mentor/evaluations', 'language', { lgspeak: 4, lgwrite: 4 }, '[آزمایشی] مکالمه و مکاتبه‌ی تجاری خوب است.');
  await apiEvaluate(r.mentor, `/api/mentor/evaluations/applications/${a}`, '/api/mentor/evaluations', 'business_knowledge', { bkmarket: 4, bkmodel: 3, bkrules: 4 }, '[آزمایشی] قیمت‌گذاری صادراتی را باید دقیق‌تر کنند.');
}

const CONDITIONAL = [
  { ccteam: 5, ccproduct: 4, ccmarket: 4, ccfit: 3 },
  { ccteam: 4, ccproduct: 3, ccmarket: 3, ccfit: 3 },
];
const ACCEPTED = [
  { ccteam: 5, ccproduct: 5, ccmarket: 4, ccfit: 4 },
  { ccteam: 4, ccproduct: 5, ccmarket: 4, ccfit: 5 },
];

async function decided(r: Roles, ids: Ids, scores: Record<string, number>[]) {
  await toCouncil(r, ids);
  await councilEval(r.council, ids.applicationId, scores[0]!, '[آزمایشی] تیم قوی است؛ گواهی استاندارد بسته‌بندی را پیش از شروع بگیرند.');
  await councilEval(r.second, ids.applicationId, scores[1]!, '[آزمایشی] بازار هدف هنوز روشن است؛ با شرط بپذیریم.');
}

async function roles(browser: Browser): Promise<Roles> {
  return {
    coach: await staff(browser, ACCOUNTS.coach),
    evaluator: await staff(browser, ACCOUNTS.evaluator),
    mentor: await staff(browser, ACCOUNTS.mentor),
    council: await staff(browser, ACCOUNTS.council),
    second: await staff(browser, SECOND_MEMBER),
  };
}

async function announceConditional(admin: Page, ids: Ids) {
  await admin.goto(`${APPLICANTS}/${ids.applicationId}`);
  const panel = admin.locator('#decision');
  await expect(panel.getByRole('heading', { name: 'اعلام نتیجه به شرکت' })).toBeVisible();
  await panel.locator('#cond-0-title').fill('[آزمایشی] گواهی استاندارد بسته‌بندی');
  await panel.locator('#cond-0-desc').fill('[آزمایشی] پیش از شروع دوره، گواهی استاندارد بسته‌بندی صادراتی محصول را بگیرید.');
  await panel.locator('#cond-0-evidence').fill('[آزمایشی] تصویر گواهی');
  await panel.getByRole('button', { name: 'افزودن شرط' }).click();
  await panel.locator('#cond-1-title').fill('[آزمایشی] برنامه‌ی ورود به بازار عراق');
  await panel.locator('#cond-1-desc').fill('[آزمایشی] برنامه‌ی یک‌صفحه‌ای ورود به بازار عراق را با قیمت‌گذاری صادراتی بفرستید.');
  await panel.getByRole('button', { name: 'اعلام نتیجه' }).click();
  await admin.getByRole('dialog').getByRole('button', { name: 'اعلام نتیجه' }).click();
  await expect(admin.getByRole('heading', { name: 'نتیجه‌ی اعلام‌شده' })).toBeVisible();
}

async function companySubmits(company: Page, title: string, response: string, file = false) {
  const item = company.getByRole('listitem').filter({ hasText: title });
  await item.getByLabel('توضیح شما').fill(response);
  if (file) {
    await item.locator('input[type=file]').setInputFiles({ name: '[آزمایشی] گواهی استاندارد.pdf', mimeType: 'application/pdf', buffer: PDF });
    await expect(item.getByRole('link', { name: '[آزمایشی] گواهی استاندارد.pdf' })).toBeVisible();
  }
  await item.getByRole('button', { name: 'ارسال برای کوچ' }).click();
  await expect(item.getByText('در حال بررسی')).toBeVisible();
}

async function coachReviews(coach: Page, title: string, verdict: 'met' | 'needs_changes', feedback = '') {
  const item = coach.locator('#decision').getByRole('listitem').filter({ hasText: title });
  await item.getByRole('button', { name: verdict === 'met' ? 'تأیید شرط' : 'نیاز به اصلاح' }).click();
  if (feedback) await item.getByLabel(/بازخورد به شرکت|چه چیزی باید اصلاح شود/).fill(feedback);
  await item.getByRole('button', { name: 'ثبت بررسی' }).click();
  await expect(item.getByText(verdict === 'met' ? 'تأیید شد' : 'برگشت برای اصلاح')).toBeVisible();
}

test.describe('admission decision', () => {
  test('conditional admission: announce, conditions, coach verification, participant', async ({ browser }) => {
    const name = `[آزمایشی] شرکت تازه، مشروط ${Date.now() % 100000}`;
    const company = (await submittedCompany(browser, name, true))!;
    const r = await roles(browser);
    const ids = await find(r.coach, name);
    await decided(r, ids, CONDITIONAL);

    const admin = await staff(browser, ACCOUNTS.superAdmin);
    await admin.goto(`${APPLICANTS}?q=${encodeURIComponent(name)}`);
    await expect(admin.getByRole('link', { name: `پرونده‌ی ${name}` })).toContainText('اعلام نتیجه');
    await announceConditional(admin, ids);

    // The company sees the message and the conditions, never the score.
    await company.goto('/workspace/company/application');
    await expect(company.getByRole('heading', { name: 'درخواست شما به‌صورت مشروط پذیرفته شد' })).toBeVisible();
    await expect(company.getByText('۳٫۷۵')).toHaveCount(0);
    await companySubmits(company, 'گواهی استاندارد بسته‌بندی', '[آزمایشی] گواهی را گرفتیم و تصویرش پیوست است.', true);

    await r.coach.goto(`/coach/companies/${ids.companyId}`);
    await coachReviews(r.coach, 'گواهی استاندارد بسته‌بندی', 'met', '[آزمایشی] گواهی معتبر است.');
    await expect(r.coach.locator('#decision').getByText('۱ از ۲ تأیید شده')).toBeVisible();

    await companySubmits(company, 'برنامه‌ی ورود به بازار عراق', '[آزمایشی] برنامه را در یک صفحه نوشتیم؛ قیمت FOB هم آمده است.');
    await r.coach.reload();
    await coachReviews(r.coach, 'برنامه‌ی ورود به بازار عراق', 'needs_changes', '[آزمایشی] قیمت‌گذاری را برای دو سطح سفارش جدا کنید.');
    await company.reload();
    await expect(company.getByText('[آزمایشی] قیمت‌گذاری را برای دو سطح سفارش جدا کنید.')).toBeVisible();
    await companySubmits(company, 'برنامه‌ی ورود به بازار عراق', '[آزمایشی] قیمت‌گذاری برای سفارش کوچک و بزرگ جدا شد.');
    await r.coach.reload();
    await coachReviews(r.coach, 'برنامه‌ی ورود به بازار عراق', 'met');

    await company.goto('/workspace/dashboard');
    await expect(company.getByText('شرط‌ها تأیید شد؛ به برنامه خوش آمدید')).toBeVisible();
    await expect(company.getByText('شرکت‌کننده‌ی فعال').first()).toBeVisible();
  });

  test('held below the cut-off: the admin rejects and the company can apply again', async ({ browser }) => {
    const name = `[آزمایشی] شرکت تازه، زیر حد ${Date.now() % 100000}`;
    const company = (await submittedCompany(browser, name, true))!;
    const r = await roles(browser);
    const ids = await find(r.coach, name);
    await coachStage(r, ids.applicationId, 'cv_review', { cvexp: 2, cvexport: 1, cvdocs: 2 }, '[آزمایشی] سابقه‌ی صادراتی ندارند و مدارک ناقص است.');

    const admin = await staff(browser, ACCOUNTS.superAdmin);
    await admin.goto(`${APPLICANTS}/${ids.applicationId}`);
    const panel = admin.locator('#decision');
    await panel.getByText('رد درخواست').click();
    await panel.locator('#held-note').fill('[آزمایشی] با کوچ هماهنگ شد؛ برای دوره‌ی بعد آماده‌تر می‌شوند.');
    await panel.getByRole('button', { name: 'رد و اعلام به شرکت' }).click();
    await admin.getByRole('dialog').getByRole('button', { name: 'رد و اعلام' }).click();
    await expect(admin.getByRole('heading', { name: 'نتیجه‌ی اعلام‌شده' })).toBeVisible();

    await company.goto('/workspace/company/application');
    await expect(company.locator('#decision')).toBeVisible();
    await expect(company.getByText('[آزمایشی] سابقه‌ی صادراتی ندارند')).toHaveCount(0);
    await expect(company.getByText('[آزمایشی] با کوچ هماهنگ شد')).toHaveCount(0);
  });

  test('only staff with program management reach the applicants', async ({ browser }) => {
    const coach = await staff(browser, ACCOUNTS.coach);
    expect((await coach.request.get(`/api/admin/programs/${PROGRAM}/applicants`, { headers: ORIGIN })).status()).toBe(403);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  const r = await roles(browser);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  const names = {
    conditional: '[آزمایشی] شرکت تازه، زعفران نمونه',
    accepted: '[آزمایشی] شرکت تازه، صنایع غذایی نمونه',
    held: '[آزمایشی] شرکت تازه، فرش دستباف نمونه',
    rejected: '[آزمایشی] شرکت تازه، سنگ ساختمانی نمونه',
    ready: '[آزمایشی] شرکت تازه، خشکبار نمونه',
  };
  const companies: Record<string, Page> = {};
  const ids: Record<string, Ids> = {};
  for (const [k, n] of Object.entries(names)) {
    companies[k] = (await submittedCompany(browser, n, true))!;
    ids[k] = await find(r.coach, n);
  }
  // conditional: announced, one condition met and one submitted; accepted: announced; held: waiting for the admin;
  // rejected: rejected from a held stage; ready: council done, waiting for the announcement.
  await decided(r, ids.conditional!, CONDITIONAL);
  await decided(r, ids.accepted!, ACCEPTED);
  await decided(r, ids.ready!, CONDITIONAL);
  await coachStage(r, ids.held!.applicationId, 'cv_review', { cvexp: 2, cvexport: 2, cvdocs: 3 }, '[آزمایشی] سابقه‌ی صادراتی کم است ولی محصول خوبی دارند.');
  await coachStage(r, ids.rejected!.applicationId, 'cv_review', { cvexp: 1, cvexport: 1, cvdocs: 2 }, '[آزمایشی] مدارک ناقص است.');
  const base = (k: string) => `/api/admin/programs/${PROGRAM}/applicants/${ids[k]!.applicationId}`;
  expect((await admin.request.post(`${base('rejected')}/held`, { data: { action: 'reject', note: '[آزمایشی] برای دوره‌ی بعد آماده‌تر می‌شوند.', message: '[آزمایشی] از درخواست شما سپاسگزاریم. این بار امکان پذیرش فراهم نشد؛ پیشنهاد می‌کنیم مدارک صادراتی را کامل کنید و در دوره‌ی بعد دوباره درخواست بدهید.' }, headers: ORIGIN })).status()).toBe(200);
  const accepted = await (await admin.request.get(base('accepted'), { headers: ORIGIN })).json();
  expect((await admin.request.post(`${base('accepted')}/announce`, { data: { message: `[آزمایشی] خوشحالیم که «${accepted.program.title}» را با شما شروع می‌کنیم. زمان جلسه‌ی آشنایی را کوچ برنامه اعلام می‌کند.`, conditions: [] }, headers: ORIGIN })).status()).toBe(200);
  await announceConditional(admin, ids.conditional!);
  const company = companies.conditional!;
  await company.goto('/workspace/company/application');
  await companySubmits(company, 'گواهی استاندارد بسته‌بندی', '[آزمایشی] گواهی را گرفتیم و تصویرش پیوست است.', true);
  await r.coach.goto(`/coach/companies/${ids.conditional!.companyId}`);
  await coachReviews(r.coach, 'گواهی استاندارد بسته‌بندی', 'met', '[آزمایشی] گواهی معتبر است.');
  await companySubmits(company, 'برنامه‌ی ورود به بازار عراق', '[آزمایشی] برنامه را در یک صفحه نوشتیم؛ قیمت FOB هم آمده است.');

  const shots: { name: string; page: Page; url: string; all?: boolean }[] = [
    { name: 'admin-applicants', page: admin, url: APPLICANTS, all: true },
    { name: 'admin-held-decision', page: admin, url: `${APPLICANTS}/${ids.held!.applicationId}`, all: true },
    { name: 'admin-announce-ready', page: admin, url: `${APPLICANTS}/${ids.ready!.applicationId}`, all: true },
    { name: 'admin-announced-conditional', page: admin, url: `${APPLICANTS}/${ids.conditional!.applicationId}` },
    { name: 'company-conditional', page: company, url: '/workspace/company/application', all: true },
    { name: 'company-conditional-dashboard', page: company, url: '/workspace/dashboard' },
    { name: 'company-accepted-dashboard', page: companies.accepted!, url: '/workspace/dashboard', all: true },
    { name: 'company-rejected', page: companies.rejected!, url: '/workspace/company/application', all: true },
    { name: 'coach-condition-review', page: r.coach, url: `/coach/companies/${ids.conditional!.companyId}`, all: true },
  ];
  const pages = [admin, company, companies.accepted!, companies.rejected!, r.coach];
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
