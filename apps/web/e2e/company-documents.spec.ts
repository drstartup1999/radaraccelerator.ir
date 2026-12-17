import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS, signIn } from './helpers';
import { call, fillProfile, OPEN_PROGRAM, ORIGIN, PDF, register } from './company-helpers';

/** Checkpoint 4.3: company documents and access-gated pages with the real next step → docs/reviews/4.3/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/4.3');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];
const pdf = (name: string) => ({ name, mimeType: 'application/pdf', buffer: PDF });

/** A draft with one file answer, made through the API (the UI flow is covered by company-application). */
async function draftWithFile(page: Page) {
  const req = page.context().request;
  const pageData = await call<{ openPrograms: { id: string; title: string }[] }>(req, 'get', '/workspace/company/application');
  const program = pageData.openPrograms.find((p) => p.title === OPEN_PROGRAM)!;
  const { current } = await call<{ current: { id: string; updatedAt: string } }>(req, 'post', '/workspace/company/application', { programId: program.id });
  const up = await req.post(`/api/workspace/company/application/${current.id}/files?field=catalog&name=${encodeURIComponent('[آزمایشی] کاتالوگ محصول.pdf')}`, { data: PDF, headers: { ...ORIGIN, 'content-type': 'application/octet-stream' } });
  expect(up.status()).toBe(201);
  const file = (await up.json()) as { id: string };
  await call(req, 'put', `/workspace/company/application/${current.id}`, { answers: { catalog: [file.id] }, expectedUpdatedAt: current.updatedAt });
}

test.describe('company documents', () => {
  test('members upload, download and delete general documents; application files are listed with their record', async ({ page }) => {
    await register(page, '[آزمایشی] شرکت تازه، مدارک');
    await fillProfile(page.context().request);
    await page.goto('/workspace/company/documents');
    await expect(page.getByRole('heading', { name: 'هنوز مدرکی ندارید' })).toBeVisible();

    await page.locator('#company-doc-input').setInputFiles([pdf('[آزمایشی] اساسنامه.pdf')]);
    await expect(page.getByText('مدرک بارگذاری شد.')).toBeVisible();
    const row = page.getByRole('listitem').filter({ hasText: '[آزمایشی] اساسنامه.pdf' });
    await expect(row.getByText('مدرک شرکت')).toBeVisible();
    const dl = await page.context().request.get((await row.getByRole('link', { name: /دانلود/ }).getAttribute('href'))!);
    expect(dl.headers()['content-type']).toBe('application/pdf');

    // The type comes from the content, not the name.
    await page.locator('#company-doc-input').setInputFiles([{ name: 'fake.pdf', mimeType: 'application/pdf', buffer: Buffer.from('plain text') }]);
    await expect(page.getByRole('alert').filter({ hasText: 'این نوع فایل پذیرفته نیست' })).toBeVisible();

    await draftWithFile(page);
    await page.reload();
    const appRow = page.getByRole('listitem').filter({ hasText: '[آزمایشی] کاتالوگ محصول.pdf' });
    await expect(appRow.getByText('پیش‌نویس درخواست')).toBeVisible();
    await expect(appRow.getByRole('link', { name: /درخواست «/ })).toHaveAttribute('href', '/workspace/company/application');
    await expect(appRow.getByRole('button', { name: /حذف/ })).toHaveCount(0);
    await page.getByRole('button', { name: /^مدارک شرکت/ }).click();
    await expect(appRow).toHaveCount(0);
    await page.getByRole('button', { name: /^همه/ }).click();

    await row.getByRole('button', { name: /حذف/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'حذف مدرک' }).click();
    await expect(page.getByText('«[آزمایشی] اساسنامه.pdf» حذف شد.')).toBeVisible();
    await expect(row).toHaveCount(0);
  });

  test('a graduated company keeps its documents read-only', async ({ page }) => {
    await signIn(page, ACCOUNTS.companyGraduated);
    await page.goto('/workspace/company/documents');
    await expect(page.getByText('فقط مشاهده', { exact: true })).toBeVisible();
    await expect(page.locator('#company-doc-input')).toHaveCount(0);
  });
});

test.describe('access-gated pages', () => {
  test('the CTA goes to the company’s actual next step', async ({ page }) => {
    await register(page, '[آزمایشی] شرکت تازه، صفحه‌ی قفل');
    await page.goto('/workspace/program');
    const next = page.getByText('قدم بعدی شما').locator('..');
    await expect(next.getByText('پروفایل شرکت را کامل کنید')).toBeVisible();
    await expect(page.getByRole('link', { name: 'تکمیل پروفایل' })).toHaveAttribute('href', '/workspace/company');

    await fillProfile(page.context().request);
    await page.reload();
    await expect(page.getByText('برنامه را انتخاب کنید و درخواست بدهید')).toBeVisible();
    await expect(page.getByRole('link', { name: 'فرم درخواست پذیرش' })).toHaveAttribute('href', '/workspace/company/application');
  });

  test('an applicant is sent to follow the application; a graduated company gets no misleading CTA', async ({ page }) => {
    await signIn(page, ACCOUNTS.companyL2);
    await page.goto('/workspace/program');
    await expect(page.getByRole('link', { name: 'پیگیری وضعیت درخواست' })).toHaveAttribute('href', '/workspace/company/application');
    await signIn(page, ACCOUNTS.companyGraduated);
    await page.goto('/workspace/program');
    await expect(page.getByText('سوابق شما در این بخش حفظ شده است.')).toBeVisible();
    await expect(page.getByText('قدم بعدی شما')).toHaveCount(0);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(300_000);
  const fresh = async (name: string) => {
    const ctx = await browser.newContext();
    const p = await ctx.newPage();
    await register(p, name);
    return p;
  };
  const empty = await fresh('[آزمایشی] شرکت تازه، بدون مدرک');
  const docs = await fresh('[آزمایشی] شرکت تازه، با مدارک');
  await fillProfile(docs.context().request);
  for (const name of ['[آزمایشی] روزنامه‌ی رسمی.pdf', '[آزمایشی] کارت بازرگانی.pdf', '[آزمایشی] اساسنامه.pdf']) {
    const r = await docs.context().request.post(`/api/workspace/company/documents?name=${encodeURIComponent(name)}`, { data: PDF, headers: { ...ORIGIN, 'content-type': 'application/octet-stream' } });
    expect(r.status()).toBe(201);
  }
  await draftWithFile(docs);
  const applicant = await browser.newPage();
  await signIn(applicant, ACCOUNTS.companyL2);
  const graduated = await browser.newPage();
  await signIn(graduated, ACCOUNTS.companyGraduated);

  const shots: { name: string; page: Page; url: string; all?: boolean; full?: boolean; before?: (p: Page) => Promise<void> }[] = [
    { name: 'documents', page: docs, url: '/workspace/company/documents', all: true, full: true },
    { name: 'documents-empty', page: empty, url: '/workspace/company/documents', full: true },
    {
      name: 'documents-delete',
      page: docs,
      url: '/workspace/company/documents',
      before: async (p) => {
        await p.getByRole('button', { name: 'حذف [آزمایشی] اساسنامه.pdf' }).click();
        await expect(p.getByRole('dialog')).toBeVisible();
      },
    },
    { name: 'documents-graduated', page: graduated, url: '/workspace/company/documents', full: true },
    { name: 'gate-registered', page: empty, url: '/workspace/program', all: true, full: true },
    { name: 'gate-ready-to-apply', page: docs, url: '/workspace/tasks', full: true },
    { name: 'gate-applicant', page: applicant, url: '/workspace/program', full: true },
    { name: 'gate-graduated', page: graduated, url: '/workspace/communication', full: true },
  ];
  const pages = [empty, docs, applicant, graduated];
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
