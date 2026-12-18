import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN, PDF, submittedCompany } from './company-helpers';
import { acceptedByAdmin, find, PROGRAM, roles, staff } from './admission-helpers';

/** Checkpoint 6.2 (a): educational library, courses and lessons, the company learning center → docs/reviews/6.2a/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/6.2a');
const VIDEO = readFileSync(path.resolve(import.meta.dirname, 'fixtures/sample-video.mp4'));
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

type Lib = { resources: { id: string; title: string; file: { kind: string } }[] };
type Course = { id: string; version: number; lessons: { id: string }[] };

async function upload(admin: Page, body: Buffer, name: string, title: string, category: string): Promise<string> {
  const qs = new URLSearchParams({ name, title, category });
  const res = await admin.request.post(`/api/admin/learning/library?${qs}`, { data: body, headers: { ...ORIGIN, 'content-type': 'application/octet-stream' } });
  expect(res.status(), await res.text()).toBe(201);
  return ((await res.json()) as Lib).resources.find((r) => r.title === title)!.id;
}

async function course(admin: Page, info: object, lessons: object[]): Promise<Course> {
  let res = await admin.request.post('/api/admin/learning/courses', { data: { ...info, version: null }, headers: ORIGIN });
  expect(res.status(), await res.text()).toBe(201);
  const c = (await res.json()) as Course;
  res = await admin.request.put(`/api/admin/learning/courses/${c.id}/lessons`, { data: { lessons, version: c.version }, headers: ORIGIN });
  expect(res.status(), await res.text()).toBe(200);
  return (await res.json()) as Course;
}

/** Archives test courses left by earlier runs, so each run shows one set. */
async function archiveTestCourses(admin: Page) {
  const list = (await (await admin.request.get('/api/admin/learning/courses', { headers: ORIGIN })).json()) as { courses: { id: string; title: string; status: string }[] };
  for (const c of list.courses.filter((x) => x.title.startsWith('[آزمایشی]') && x.status !== 'archived')) {
    const v = await (await admin.request.get(`/api/admin/learning/courses/${c.id}`, { headers: ORIGIN })).json();
    const res = await admin.request.put(`/api/admin/learning/courses/${c.id}`, { data: { title: v.title, summary: v.summary, objectives: v.objectives, status: 'archived', programIds: v.programIds, version: v.version }, headers: ORIGIN });
    expect(res.status(), await res.text()).toBe(200);
  }
  const lib = (await (await admin.request.get('/api/admin/learning/library', { headers: ORIGIN })).json()) as Lib;
  for (const r of lib.resources.filter((x) => x.title.startsWith('[آزمایشی]'))) {
    expect((await admin.request.post(`/api/admin/learning/library/${r.id}/archive`, { headers: ORIGIN })).status()).toBe(200);
  }
}

/** Test library and courses, all marked [آزمایشی]. */
async function seedLearning(admin: Page) {
  await archiveTestCourses(admin);
  const video = await upload(admin, VIDEO, 'market-intro.mp4', '[آزمایشی] ویدئوی معرفی انتخاب بازار هدف', 'بازاریابی بین‌المللی');
  const docs = await upload(admin, PDF, 'export-docs.pdf', '[آزمایشی] فهرست اسناد اولین محموله', 'اسناد و مقررات صادرات');
  const sheet = await upload(admin, PDF, 'market-matrix.pdf', '[آزمایشی] قالب ماتریس مقایسه‌ی بازارها', 'قالب‌ها و ابزارها');
  const price = await upload(admin, PDF, 'pricing.pdf', '[آزمایشی] راهنمای قیمت‌گذاری صادراتی', 'قالب‌ها و ابزارها');
  const body = '[آزمایشی] برای انتخاب بازار هدف، سه بازار نزدیک را با معیارهای اندازه‌ی تقاضا، تعرفه و هزینه‌ی حمل مقایسه کنید.\n\n[آزمایشی] جدول مقایسه را از منابع همین درس بردارید و برای هر بازار امتیاز بدهید.';
  const basics = await course(
    admin,
    { title: '[آزمایشی] مبانی صادرات', summary: '[آزمایشی] از انتخاب بازار هدف تا آماده‌کردن اسناد اولین محموله.', objectives: ['[آزمایشی] انتخاب یک بازار هدف با داده', '[آزمایشی] آماده‌کردن اسناد صادرات'], status: 'published', programIds: [PROGRAM] },
    [
      { id: null, title: '[آزمایشی] انتخاب بازار هدف', body, videoResourceId: video, resourceIds: [sheet], minutes: 18 },
      { id: null, title: '[آزمایشی] اسناد اولین محموله', body: '[آزمایشی] فهرست اسناد را بخوانید و برای محموله‌ی خودتان تکمیل کنید.', videoResourceId: null, resourceIds: [docs], minutes: 12 },
      { id: null, title: '[آزمایشی] قیمت‌گذاری صادراتی', body: '[آزمایشی] قیمت تمام‌شده را تا مقصد حساب کنید.', videoResourceId: null, resourceIds: [price], minutes: 15 },
    ],
  );
  const marketing = await course(
    admin,
    { title: '[آزمایشی] بازاریابی دیجیتال بین‌المللی', summary: '[آزمایشی] حضور آنلاین برای خریداران خارجی: وب‌سایت، کاتالوگ و شبکه‌های حرفه‌ای.', objectives: [], status: 'published', programIds: [PROGRAM] },
    [
      { id: null, title: '[آزمایشی] کاتالوگ انگلیسی', body: '[آزمایشی] ساختار یک کاتالوگ صادراتی خوب.', videoResourceId: video, resourceIds: [], minutes: 20 },
      { id: null, title: '[آزمایشی] شبکه‌های حرفه‌ای', body: '[آزمایشی] پروفایل شرکت را برای خریداران کامل کنید.', videoResourceId: null, resourceIds: [], minutes: 10 },
    ],
  );
  await course(admin, { title: '[آزمایشی] مذاکره با خریدار خارجی', summary: '[آزمایشی] آماده‌شدن برای اولین جلسه‌ی مذاکره.', objectives: [], status: 'published', programIds: [PROGRAM] }, [
    { id: null, title: '[آزمایشی] پیش از جلسه', body: '[آزمایشی] فهرست پرسش‌ها و حد قیمت.', videoResourceId: null, resourceIds: [], minutes: 25 },
  ]);
  return { video, docs, sheet, basics, marketing };
}

test.describe('learning', () => {
  test('the admin uploads to the library and builds a course in the editor', async ({ browser }) => {
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    await upload(admin, PDF, 'guide.pdf', '[آزمایشی] راهنمای ثبت سفارش', 'اسناد و مقررات صادرات');
    await admin.goto('/admin/programs/library');
    await expect(admin.getByRole('heading', { name: '[آزمایشی] راهنمای ثبت سفارش' }).first()).toBeVisible();
    await admin.locator('#up-file').setInputFiles({ name: 'intro.mp4', mimeType: 'video/mp4', buffer: VIDEO });
    await admin.getByLabel('عنوان', { exact: true }).fill('[آزمایشی] ویدئوی خوش‌آمد');
    await admin.getByLabel('دسته', { exact: true }).fill('معرفی برنامه');
    await admin.getByRole('button', { name: 'بارگذاری در کتابخانه' }).click();
    await expect(admin.getByRole('status').filter({ hasText: 'منبع به کتابخانه اضافه شد.' })).toBeVisible();
    await expect(admin.getByRole('heading', { name: '[آزمایشی] ویدئوی خوش‌آمد' })).toBeVisible();

    await admin.getByRole('link', { name: 'دوره‌های آموزشی' }).click();
    await admin.getByRole('link', { name: 'دوره‌ی جدید' }).first().click();
    await admin.getByLabel('عنوان دوره').fill('[آزمایشی] آشنایی با برنامه');
    await admin.getByLabel('معرفی دوره').fill('[آزمایشی] آن‌چه در ماه اول برنامه اتفاق می‌افتد.');
    await admin.getByRole('button', { name: 'ساختن دوره' }).click();
    await expect(admin.getByRole('heading', { name: '[آزمایشی] آشنایی با برنامه', level: 1 })).toBeVisible();
    await admin.getByRole('button', { name: 'درس تازه' }).click();
    await admin.getByLabel('عنوان درس').fill('[آزمایشی] خوش‌آمد');
    const pick = admin.getByLabel('ویدئوی درس');
    await pick.selectOption((await pick.locator('option', { hasText: 'ویدئوی خوش‌آمد' }).first().getAttribute('value'))!);
    await admin.getByRole('button', { name: 'ذخیره‌ی درس‌ها' }).click();
    await expect(admin.getByRole('status').filter({ hasText: 'درس‌ها ذخیره شد.' })).toBeVisible();
    await admin.getByRole('radio', { name: 'منتشرشده' }).check();
    await admin.getByRole('checkbox', { name: /دوره‌ی بعدی شتاب‌دهی صادرات/ }).check();
    await admin.getByRole('button', { name: 'ذخیره‌ی اطلاعات' }).click();
    await expect(admin.getByRole('status').filter({ hasText: 'اطلاعات دوره ذخیره شد.' })).toBeVisible();
  });

  test('a participant learns: course, lesson with video, resources and progress', async ({ browser }) => {
    test.setTimeout(300_000);
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    const { basics } = await seedLearning(admin);
    const r = await roles(browser);
    const name = '[آزمایشی] شرکت یادگیرنده';
    const company = (await submittedCompany(browser, name, true))!;
    const ids = await find(r.coach, name);
    await acceptedByAdmin(r, admin, ids);

    await company.goto('/workspace/program');
    await expect(company.getByRole('heading', { name: 'مرکز آموزش' })).toBeVisible();
    const tile = company.getByRole('listitem').filter({ hasText: '[آزمایشی] مبانی صادرات' }).first();
    await tile.getByRole('link', { name: /شروع دوره/ }).click();
    await expect(company.getByRole('heading', { name: '[آزمایشی] انتخاب بازار هدف', level: 1 })).toBeVisible();
    await expect(company.locator('video')).toBeVisible();
    const status = await company.evaluate(async (src) => (await fetch(src, { headers: { range: 'bytes=0-99' } })).status, `/api/workspace/company/learning/resources/${(await (await company.request.get(`/api/workspace/company/learning/courses/${basics.id}/lessons/${basics.lessons[0]!.id}`, { headers: ORIGIN })).json()).video.resourceId}/file`);
    expect(status).toBe(206);
    await company.getByRole('button', { name: 'این درس را تمام کردم' }).click();
    await expect(company.getByRole('status').filter({ hasText: 'این درس برای شرکت شما ثبت شد.' })).toBeVisible();
    await company.getByRole('link', { name: /درس بعد/ }).click();
    await expect(company.getByRole('heading', { name: '[آزمایشی] اسناد اولین محموله', level: 1 })).toBeVisible();
    await company.getByRole('link', { name: '[آزمایشی] مبانی صادرات' }).click();
    await expect(company.getByText('۱ از ۳ درس')).toBeVisible();
    await company.goto('/workspace/program/resources');
    await expect(company.getByText('[آزمایشی] فهرست اسناد اولین محموله')).toBeVisible();
  });

  test('before acceptance only the course list is shown; other roles cannot manage', async ({ browser }) => {
    const l1 = await staff(browser, ACCOUNTS.companyL1);
    await l1.goto('/workspace/program');
    await expect(l1.getByRole('heading', { name: 'مرکز آموزش' })).toBeVisible();
    expect((await l1.request.get('/api/workspace/company/learning/resources', { headers: ORIGIN })).status()).toBe(403);
    await l1.goto('/workspace/program/resources');
    await expect(l1).toHaveURL(/\/workspace\/program$/);
    const coach = await staff(browser, ACCOUNTS.coach);
    expect((await coach.request.get('/api/admin/learning/library', { headers: ORIGIN })).status()).toBe(403);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  const { basics, marketing } = await seedLearning(admin);
  const r = await roles(browser);
  const name = '[آزمایشی] شرکت تازه، زعفران نمونه';
  const company = (await submittedCompany(browser, name, true))!;
  const ids = await find(r.coach, name);
  await acceptedByAdmin(r, admin, ids);
  const done = async (c: Course, i: number) => expect((await company.request.post(`/api/workspace/company/learning/courses/${c.id}/lessons/${c.lessons[i]!.id}/complete`, { headers: ORIGIN })).status()).toBe(200);
  await done(basics, 0);
  await done(marketing, 0);
  await done(marketing, 1);
  const l1 = await staff(browser, ACCOUNTS.companyL1);

  const shots: { name: string; page: Page; url: string; all?: boolean }[] = [
    { name: 'admin-library', page: admin, url: '/admin/programs/library', all: true },
    { name: 'admin-courses', page: admin, url: '/admin/programs/learning', all: true },
    { name: 'admin-course-editor', page: admin, url: `/admin/programs/learning/${basics.id}`, all: true },
    { name: 'admin-course-new', page: admin, url: '/admin/programs/learning/new' },
    { name: 'company-program-learning', page: company, url: '/workspace/program', all: true },
    { name: 'company-course', page: company, url: `/workspace/program/courses/${basics.id}`, all: true },
    { name: 'company-lesson-video', page: company, url: `/workspace/program/courses/${basics.id}/${basics.lessons[0]!.id}`, all: true },
    { name: 'company-lesson-resources', page: company, url: `/workspace/program/courses/${basics.id}/${basics.lessons[1]!.id}` },
    { name: 'company-resources', page: company, url: '/workspace/program/resources', all: true },
    { name: 'company-learning-preview', page: l1, url: '/workspace/program' },
  ];
  const all = [admin, company, l1];
  for (const theme of ['light', 'dark'] as const) {
    for (const p of all) {
      await p.request.patch('/api/me/preferences', { data: { theme }, headers: ORIGIN });
      await p.context().addCookies([{ name: 'radar_theme', value: theme, url: 'http://localhost:3000' }]);
    }
    for (const vp of VIEWPORTS) {
      for (const sh of shots) {
        if (!sh.all && !(theme === 'light' && (vp.name === 'desktop' || vp.name === 'mobile'))) continue;
        await sh.page.setViewportSize({ width: vp.width, height: vp.height });
        await sh.page.goto(sh.url);
        await sh.page.waitForLoadState('networkidle');
        await sh.page.evaluate(() => document.fonts.ready);
        // Show the first frame of each video rather than a black box.
        await sh.page.evaluate(async () => {
          for (const v of Array.from(document.querySelectorAll('video'))) {
            if (v.readyState < 2) await new Promise((res) => { v.addEventListener('loadeddata', res, { once: true }); setTimeout(res, 3000); });
            v.currentTime = 1.5;
            await new Promise((res) => { v.addEventListener('seeked', res, { once: true }); setTimeout(res, 2000); });
          }
          window.scrollTo(0, 0);
        });
        await sh.page.waitForTimeout(350);
        const overflow = await sh.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${sh.name} ${vp.name} has horizontal overflow`).toBeLessThanOrEqual(0);
        await sh.page.screenshot({ path: `${OUT}/${sh.name}--${vp.name}-${theme}.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
      }
    }
  }
  for (const p of all) await p.request.patch('/api/me/preferences', { data: { theme: 'light' }, headers: ORIGIN });
});
