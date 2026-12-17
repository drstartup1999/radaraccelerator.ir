import path from 'node:path';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { ACCOUNTS, signIn, TEST_CODE } from './helpers';

/** Checkpoints 4.2 and 4.2b: admission application with file questions → docs/reviews/4.2b/ (4.2's own set stays in docs/reviews/4.2/). */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/4.2b');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];
const ORIGIN = { origin: 'http://localhost:3000' };
const API = process.env.API_URL ?? 'http://localhost:4000';
const OPEN_PROGRAM = '[آزمایشی] دوره‌ی بعدی شتاب‌دهی صادرات';
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'.padEnd(48_000, ' '));
const mobile = () => `09${String(Date.now()).slice(-6)}${Math.floor(Math.random() * 900 + 100)}`;

async function call<T>(req: APIRequestContext, method: 'get' | 'post' | 'put', url: string, data?: unknown): Promise<T> {
  const res = await req[method](`/api${url}`, { data, headers: ORIGIN });
  expect(res.status(), `${method} ${url}: ${await res.text()}`).toBeLessThan(300);
  return (await res.json()) as T;
}

/** A brand-new level-1 company, signed in (cleaned up by the "[آزمایشی] شرکت تازه" rule before screenshots). */
async function register(page: Page, companyName = '[آزمایشی] شرکت تازه برای درخواست') {
  const m = mobile();
  const req = page.context().request;
  expect((await req.post(`${API}/auth/otp/request`, { data: { mobile: m, purpose: 'register' } })).status()).toBe(200);
  const res = await req.post(`${API}/auth/register`, { data: { mobile: m, code: TEST_CODE, fullName: 'سارا [آزمایشی] محمدی', companyName } });
  expect(res.status()).toBe(200);
  const cookie = res.headers()['set-cookie']?.match(/radar_session=([^;]+)/)?.[1];
  await page.context().addCookies([{ name: 'radar_session', value: cookie!, domain: 'localhost', path: '/', httpOnly: true, sameSite: 'Lax' }]);
}

/** Completes the profile through the API with placeholder content. */
async function fillProfile(req: APIRequestContext) {
  const v = await call<{ profile: Record<string, unknown>; updatedAt: string }>(req, 'get', '/workspace/company/profile');
  const team = await call<{ members: { userId: string }[] }>(req, 'get', '/workspace/company/team');
  await call(req, 'put', '/workspace/company/profile', {
    profile: {
      name: v.profile.name,
      legalKind: 'team',
      nationalId: '',
      registrationNo: '',
      foundedYear: '۱۳۹۸',
      city: 'اصفهان',
      sector: '[آزمایشی] صنایع غذایی',
      products: '[آزمایشی] محصول نمونه؛ اطلاعات واقعی شرکت نیست.',
      businessModel: '[آزمایشی] تولید و فروش عمده.',
      domesticMarket: '[آزمایشی] استان‌های مرکزی.',
      exportStatus: 'indirect',
      exportCountries: ['عراق'],
      exportNote: '',
      phone: '03132123456',
      email: '',
      website: '',
      address: '[آزمایشی] اصفهان، نشانی نمونه',
      representativeId: team.members[0]!.userId,
    },
    expectedUpdatedAt: v.updatedAt,
  });
}

async function startDraft(page: Page) {
  await page.goto('/workspace/company/application');
  await page.waitForLoadState('networkidle');
  await page.getByRole('listitem').filter({ hasText: OPEN_PROGRAM }).getByRole('button', { name: 'شروع درخواست' }).click();
  await expect(page.getByRole('navigation', { name: 'بخش‌های فرم درخواست' })).toBeVisible();
  await page.waitForLoadState('networkidle');
}

const saved = (page: Page) => expect(page.getByRole('status').filter({ hasText: /^ذخیره شد/ })).toBeVisible({ timeout: 10_000 });

/** Answers every required question of the test form, section by section. */
async function answerAll(page: Page) {
  await page.locator('#app-whyjoin').fill('[آزمایشی] می‌خواهیم صادرات را از بازار همسایه شروع کنیم.');
  await page.getByRole('radio', { name: '[آزمایشی] اولین صادرات' }).check();
  await page.getByRole('button', { name: /^بعدی:/ }).click();
  await page.getByRole('group', { name: /کارت بازرگانی/ }).getByRole('radio', { name: 'بله' }).check();
  await page.locator('#app-staff').fill('۱۲');
  await page.getByRole('checkbox', { name: '[آزمایشی] کشورهای همسایه' }).check();
  await page.locator('#app-catalog').setInputFiles({ name: '[آزمایشی] کاتالوگ محصول.pdf', mimeType: 'application/pdf', buffer: PDF });
  await expect(page.getByRole('link', { name: '[آزمایشی] کاتالوگ محصول.pdf' })).toBeVisible();
  await page.getByRole('button', { name: /^بعدی:/ }).click();
  await page.locator('#app-owner').fill('[آزمایشی] سارا محمدی');
  await page.getByRole('group', { name: /جلسات هفتگی/ }).getByRole('radio', { name: 'بله' }).check();
}

test.describe('company application', () => {
  test('a company fills the application step by step with autosave, reviews and submits it', async ({ page }) => {
    await register(page);
    await fillProfile(page.context().request);
    await startDraft(page);
    // Score criteria are for evaluators only.
    await expect(page.getByText('ارزیابی کارشناس')).toHaveCount(0);
    await page.locator('#app-whyjoin').fill('[آزمایشی] انگیزه‌ی نمونه');
    await saved(page);
    await page.reload();
    await expect(page.locator('#app-whyjoin')).toHaveValue('[آزمایشی] انگیزه‌ی نمونه');
    // Leaving a section with a missing answer marks it.
    await page.getByRole('button', { name: /^بعدی:/ }).click();
    await page.getByRole('button', { name: /انگیزه و هدف/ }).first().click();
    await expect(page.getByText('به این پرسش پاسخ دهید.')).toBeVisible();
    // A file whose content is not what its name says is refused by the server.
    await page.getByRole('button', { name: /^بعدی:/ }).click();
    await page.locator('#app-catalog').setInputFiles({ name: 'نامه.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not really a pdf') });
    await expect(page.getByRole('alert').filter({ hasText: 'این نوع فایل پذیرفته نیست' })).toBeVisible();
    await page.getByRole('navigation', { name: 'بخش‌های فرم درخواست' }).getByRole('button', { name: /انگیزه و هدف/ }).click();
    await answerAll(page);
    await page.getByRole('button', { name: 'بازبینی و ارسال' }).last().click();
    await expect(page.getByText('همه‌چیز برای ارسال آماده است.')).toBeVisible();
    const download = await page.context().request.get(await page.getByRole('link', { name: '[آزمایشی] کاتالوگ محصول.pdf' }).getAttribute('href') ?? '', { headers: ORIGIN });
    expect(download.status()).toBe(200);
    expect(download.headers()['content-type']).toBe('application/pdf');
    await expect(page.getByText('[آزمایشی] کشورهای همسایه')).toBeVisible();
    await page.getByRole('button', { name: 'ارسال درخواست' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'ارسال نهایی درخواست' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'ارسال درخواست' }).click();
    await expect(page.getByRole('heading', { name: 'درخواست شما ارسال شد' })).toBeVisible();
    await expect(page.getByText('پاسخ‌های ارسال‌شده')).toBeVisible();
    await page.goto('/workspace/dashboard');
    await expect(page.getByRole('heading', { level: 2, name: 'درخواست را پیگیری کنید' })).toBeVisible();
  });

  test('submission waits for a complete profile and answers; a draft can be discarded', async ({ page }) => {
    await register(page);
    await startDraft(page);
    await page.getByRole('navigation', { name: 'بخش‌های فرم درخواست' }).getByRole('button', { name: /بازبینی و ارسال/ }).click();
    await expect(page.getByText('پروفایل شرکت کامل نیست.')).toBeVisible();
    await expect(page.getByText('همه‌ی پرسش‌های لازم فرم پاسخ داده نشده‌اند.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'ارسال درخواست' })).toBeDisabled();
    await expect(page.getByText('پاسخ داده نشده').first()).toBeVisible();
    // The dashboard points back to the draft.
    await page.goto('/workspace/dashboard');
    await expect(page.getByText('درخواست را کامل و ارسال کنید').first()).toBeVisible();
    await page.getByRole('link', { name: /ادامه‌ی درخواست/ }).first().click();
    await expect(page).toHaveURL(/\/workspace\/company\/application$/);
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'حذف پیش‌نویس' }).click();
    await page.getByRole('dialog', { name: 'حذف پیش‌نویس درخواست' }).getByRole('button', { name: 'حذف پیش‌نویس' }).click();
    await expect(page.getByRole('heading', { name: 'برنامه‌های در حال ثبت‌نام' })).toBeVisible();
  });

  test('an applicant without an application here sees why, and staff have no access', async ({ page }) => {
    await signIn(page, ACCOUNTS.companyL2);
    await page.goto('/workspace/company/application');
    await expect(page.getByRole('heading', { name: 'درخواست تازه‌ای در کار نیست' })).toBeVisible();
    const res = await page.context().request.get('/api/workspace/company/application', { headers: ORIGIN });
    expect(res.status()).toBe(200);
    await signIn(page, ACCOUNTS.coach);
    expect((await page.context().request.get('/api/workspace/company/application', { headers: ORIGIN })).status()).toBe(403);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(400_000);
  const fresh = async (name: string) => {
    const ctx = await browser.newContext();
    const p = await ctx.newPage();
    await register(p, name);
    return p;
  };
  // 1. Choosing a program, with the profile still incomplete.
  const choose = await fresh('[آزمایشی] شرکت تازه، انتخاب برنامه');
  // 2. A draft half answered, and its review with blockers.
  const draft = await fresh('[آزمایشی] شرکت تازه، پیش‌نویس');
  await fillProfile(draft.context().request);
  await startDraft(draft);
  await draft.locator('#app-whyjoin').fill('[آزمایشی] می‌خواهیم صادرات را از بازار کشورهای همسایه شروع کنیم و تیم فروش خارجی بسازیم.');
  await draft.getByRole('radio', { name: '[آزمایشی] اولین صادرات' }).check();
  await saved(draft);
  // 3. A complete draft ready for submission, then a submitted one.
  const ready = await fresh('[آزمایشی] شرکت تازه، آماده‌ی ارسال');
  await fillProfile(ready.context().request);
  await startDraft(ready);
  await answerAll(ready);
  await saved(ready);
  const done = await fresh('[آزمایشی] شرکت تازه، ارسال‌شده');
  await fillProfile(done.context().request);
  await startDraft(done);
  await answerAll(done);
  await saved(done);
  await done.getByRole('button', { name: 'بازبینی و ارسال' }).last().click();
  await done.getByRole('button', { name: 'ارسال درخواست' }).first().click();
  await done.getByRole('dialog').getByRole('button', { name: 'ارسال درخواست' }).click();
  await expect(done.getByRole('heading', { name: 'درخواست شما ارسال شد' })).toBeVisible();
  const applicant = await browser.newPage();
  await signIn(applicant, ACCOUNTS.companyL2);
  const admin = await browser.newPage();
  await signIn(admin, ACCOUNTS.superAdmin);

  const toReview = async (p: Page) => {
    await p.getByRole('navigation', { name: 'بخش‌های فرم درخواست' }).getByRole('button', { name: /بازبینی و ارسال/ }).click();
    await p.waitForTimeout(200);
  };
  const shots: { name: string; page: Page; url: string; all?: boolean; full?: boolean; before?: (p: Page) => Promise<void> }[] = [
    { name: 'choose-program', page: choose, url: '/workspace/company/application', all: true, full: true },
    { name: 'draft-step', page: draft, url: '/workspace/company/application', all: true, full: true },
    {
      name: 'draft-errors',
      page: draft,
      url: '/workspace/company/application',
      full: true,
      before: async (p) => {
        await p.getByRole('button', { name: /^بعدی:/ }).click();
        await p.locator('#app-staff').fill('۰');
        await p.getByRole('button', { name: /^بعدی:/ }).click();
        await p.getByRole('navigation', { name: 'بخش‌های فرم درخواست' }).getByRole('button', { name: /آمادگی صادراتی/ }).click();
        await expect(p.getByText('کمترین مقدار ۱ است.')).toBeVisible();
      },
    },
    {
      name: 'draft-files',
      page: ready,
      url: '/workspace/company/application',
      all: true,
      full: true,
      before: async (p) => {
        await p.getByRole('navigation', { name: 'بخش‌های فرم درخواست' }).getByRole('button', { name: /آمادگی صادراتی/ }).click();
        await expect(p.getByRole('link', { name: '[آزمایشی] کاتالوگ محصول.pdf' })).toBeVisible();
      },
    },
    { name: 'review-blocked', page: draft, url: '/workspace/company/application', full: true, before: toReview },
    { name: 'review-ready', page: ready, url: '/workspace/company/application', all: true, full: true, before: toReview },
    {
      name: 'submit-confirm',
      page: ready,
      url: '/workspace/company/application',
      before: async (p) => {
        await toReview(p);
        await p.getByRole('button', { name: 'ارسال درخواست' }).first().click();
        await expect(p.getByRole('dialog')).toBeVisible();
      },
    },
    { name: 'submitted', page: done, url: '/workspace/company/application', all: true, full: true },
    { name: 'dashboard-draft', page: draft, url: '/workspace/dashboard', full: true },
    {
      name: 'builder-file-question',
      page: admin,
      url: '/admin/reports/templates/00000000-0000-4000-8200-000000000001',
      before: async (p) => {
        await p.getByText('[آزمایشی] کاتالوگ محصول یا معرفی‌نامه‌ی شرکت').first().click();
        await expect(p.getByText('نوع فایل‌های مجاز')).toBeVisible();
        await p.getByText('نوع فایل‌های مجاز').scrollIntoViewIfNeeded();
      },
    },
    { name: 'applicant-no-application', page: applicant, url: '/workspace/company/application', full: true },
  ];
  const pages = [choose, draft, ready, done, applicant, admin];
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
        if (s.before) await s.before(s.page);
        if (s.full) await s.page.evaluate(() => window.scrollTo(0, 0));
        await s.page.waitForTimeout(350);
        const overflow = await s.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${s.name} ${vp.name} has horizontal overflow`).toBeLessThanOrEqual(0);
        await s.page.screenshot({ path: `${OUT}/${s.name}--${vp.name}-${theme}.jpg`, fullPage: !!s.full, type: 'jpeg', quality: 80 });
      }
    }
  }
  for (const p of pages) await p.request.patch('/api/me/preferences', { data: { theme: 'light' }, headers: ORIGIN });
});
