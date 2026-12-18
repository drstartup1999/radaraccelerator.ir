import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN, submittedCompany } from './company-helpers';
import { acceptedByAdmin, find, PROGRAM, roles, staff } from './admission-helpers';
import { archiveTestCourses, course, type Course } from './learning-helpers';

/** Checkpoint 6.2 (b): end-of-lesson quizzes and learning progress on the dashboard and in coach monitoring → docs/reviews/6.2b/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/6.2b');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

const QUIZ = {
  passPercent: 70,
  questions: [
    { id: 'q1', text: '[آزمایشی] کدام معیار برای مقایسه‌ی بازارها مهم‌تر است؟', multiple: false, options: [{ id: 'a', text: '[آزمایشی] اندازه‌ی تقاضا', correct: true }, { id: 'b', text: '[آزمایشی] رنگ پرچم کشور', correct: false }, { id: 'c', text: '[آزمایشی] فاصله تا پایتخت', correct: false }] },
    { id: 'q2', text: '[آزمایشی] کدام موارد در هزینه‌ی تمام‌شده تا مقصد حساب می‌شوند؟', multiple: true, options: [{ id: 'a', text: '[آزمایشی] هزینه‌ی حمل', correct: true }, { id: 'b', text: '[آزمایشی] تعرفه‌ی گمرکی', correct: true }, { id: 'c', text: '[آزمایشی] اجاره‌ی دفتر مرکزی', correct: false }] },
    { id: 'q3', text: '[آزمایشی] جدول مقایسه را باید برای چند بازار پر کرد؟', multiple: false, options: [{ id: 'a', text: '[آزمایشی] یک بازار', correct: false }, { id: 'b', text: '[آزمایشی] سه بازار نزدیک', correct: true }] },
  ],
};
const lessonText = '[آزمایشی] سه بازار نزدیک را با معیارهای اندازه‌ی تقاضا، تعرفه و هزینه‌ی حمل مقایسه کنید.';

async function seedQuizCourse(admin: Page): Promise<Course> {
  await archiveTestCourses(admin);
  return course(
    admin,
    { title: '[آزمایشی] مبانی صادرات', summary: '[آزمایشی] انتخاب بازار هدف و قیمت‌گذاری، با آزمون پایان هر درس.', objectives: ['[آزمایشی] انتخاب یک بازار هدف با داده'], status: 'published', programIds: [PROGRAM] },
    [
      { id: null, title: '[آزمایشی] انتخاب بازار هدف', body: lessonText, videoResourceId: null, resourceIds: [], minutes: 18, quiz: QUIZ },
      { id: null, title: '[آزمایشی] قیمت‌گذاری صادراتی', body: '[آزمایشی] قیمت تمام‌شده را تا مقصد حساب کنید.', videoResourceId: null, resourceIds: [], minutes: 15, quiz: null },
      { id: null, title: '[آزمایشی] اسناد اولین محموله', body: '[آزمایشی] فهرست اسناد را کامل کنید.', videoResourceId: null, resourceIds: [], minutes: 12, quiz: { passPercent: 50, questions: [QUIZ.questions[0]] } },
    ],
  );
}

const attempt = (p: Page, c: Course, i: number, answers: Record<string, string[]>) => p.request.post(`/api/workspace/company/learning/courses/${c.id}/lessons/${c.lessons[i]!.id}/quiz`, { data: { answers }, headers: ORIGIN });

test.describe('quizzes', () => {
  test('the admin adds an end-of-lesson quiz in the course editor', async ({ browser }) => {
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    const c = await seedQuizCourse(admin);
    await admin.goto(`/admin/programs/learning/${c.id}`);
    const second = admin.locator('li.rounded-card').nth(1);
    await expect(second.getByLabel('عنوان درس')).toHaveValue('[آزمایشی] قیمت‌گذاری صادراتی');
    await second.getByRole('checkbox', { name: 'آزمون پایان درس' }).check();
    await second.getByRole('textbox', { name: 'پرسش ۱', exact: true }).fill('[آزمایشی] قیمت تمام‌شده تا کجا حساب می‌شود؟');
    await second.getByLabel('متن گزینه‌ی ۱ پرسش ۱').fill('[آزمایشی] تا مقصد');
    await second.getByLabel('متن گزینه‌ی ۲ پرسش ۱').fill('[آزمایشی] تا درِ کارخانه');
    await second.getByRole('radio', { name: 'گزینه‌ی ۱ درست است' }).check();
    await admin.getByRole('button', { name: 'ذخیره‌ی درس‌ها' }).click();
    await expect(admin.getByRole('status').filter({ hasText: 'درس‌ها ذخیره شد.' })).toBeVisible();
    const saved = await (await admin.request.get(`/api/admin/learning/courses/${c.id}`, { headers: ORIGIN })).json();
    expect(saved.lessons[1].quiz.questions[0].options[0].correct).toBe(true);
  });

  test('a participant fails then passes a quiz; coach and dashboard show progress', async ({ browser }) => {
    test.setTimeout(300_000);
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    const c = await seedQuizCourse(admin);
    const r = await roles(browser);
    const name = '[آزمایشی] شرکت آزمون‌دهنده';
    const company = (await submittedCompany(browser, name, true))!;
    const ids = await find(r.coach, name);
    await acceptedByAdmin(r, admin, ids);

    await company.goto(`/workspace/program/courses/${c.id}/${c.lessons[0]!.id}`);
    await expect(company.getByRole('heading', { name: 'آزمون پایان درس' })).toBeVisible();
    await expect(company.getByRole('button', { name: 'این درس را تمام کردم' })).toHaveCount(0);
    // The right options are never sent to the company.
    const lesson = await (await company.request.get(`/api/workspace/company/learning/courses/${c.id}/lessons/${c.lessons[0]!.id}`, { headers: ORIGIN })).text();
    expect(lesson).not.toContain('"correct"');
    await company.getByRole('button', { name: 'ارسال پاسخ‌ها' }).click();
    await expect(company.getByText('به همه‌ی پرسش‌ها پاسخ دهید.')).toBeVisible();
    await company.getByRole('radio', { name: '[آزمایشی] اندازه‌ی تقاضا' }).check();
    await company.getByRole('checkbox', { name: '[آزمایشی] هزینه‌ی حمل' }).check();
    await company.getByRole('radio', { name: '[آزمایشی] یک بازار' }).check();
    await company.getByRole('button', { name: 'ارسال پاسخ‌ها' }).click();
    await expect(company.getByText(/این بار ۰٪|این بار ۳۳٪/)).toBeVisible();
    await expect(company.getByText('نادرست').first()).toBeVisible();
    await company.getByRole('checkbox', { name: '[آزمایشی] تعرفه‌ی گمرکی' }).check();
    await company.getByRole('radio', { name: '[آزمایشی] سه بازار نزدیک' }).check();
    await company.getByRole('button', { name: 'ارسال دوباره' }).click();
    await expect(company.getByText('قبول شدید: ۱۰۰٪')).toBeVisible();
    expect((await attempt(company, c, 0, { q1: ['a'], q2: ['a', 'b'], q3: ['b'] })).status()).toBe(409);

    await company.goto('/workspace');
    await expect(company.getByRole('heading', { name: 'آموزش' })).toBeVisible();
    await expect(company.getByText('[آزمایشی] قیمت‌گذاری صادراتی')).toBeVisible();

    await r.coach.goto(`/coach/monitoring/${ids.companyId}/learning`);
    await expect(r.coach.getByRole('heading', { name: '[آزمایشی] مبانی صادرات' })).toBeVisible();
    await expect(r.coach.getByText('آزمون: بهترین ۱۰۰٪ از ۷۰٪، در ۲ تلاش')).toBeVisible();
    const mentor = await staff(browser, ACCOUNTS.mentor);
    expect((await mentor.request.get(`/api/coach/monitoring/${ids.companyId}/learning`, { headers: ORIGIN })).status()).toBe(403);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  const c = await seedQuizCourse(admin);
  const r = await roles(browser);
  const name = '[آزمایشی] شرکت تازه، زعفران نمونه';
  const company = (await submittedCompany(browser, name, true))!;
  const ids = await find(r.coach, name);
  await acceptedByAdmin(r, admin, ids);
  expect((await attempt(company, c, 0, { q1: ['a'], q2: ['a'], q3: ['a'] })).status()).toBe(200);
  expect((await company.request.post(`/api/workspace/company/learning/courses/${c.id}/lessons/${c.lessons[1]!.id}/complete`, { headers: ORIGIN })).status()).toBe(200);
  // A second company (fresh) for the untouched quiz.
  const fresh = (await submittedCompany(browser, '[آزمایشی] شرکت تازه‌وارد آموزش', true))!;
  await acceptedByAdmin(r, admin, await find(r.coach, '[آزمایشی] شرکت تازه‌وارد آموزش'));

  const shots: { name: string; page: Page; url: string; all?: boolean }[] = [
    { name: 'admin-lesson-quiz-editor', page: admin, url: `/admin/programs/learning/${c.id}`, all: true },
    { name: 'company-quiz-new', page: fresh, url: `/workspace/program/courses/${c.id}/${c.lessons[0]!.id}`, all: true },
    { name: 'company-quiz-retry', page: company, url: `/workspace/program/courses/${c.id}/${c.lessons[0]!.id}`, all: true },
    { name: 'company-course-quiz-marks', page: company, url: `/workspace/program/courses/${c.id}` },
    { name: 'company-dashboard-learning', page: company, url: '/workspace', all: true },
    { name: 'coach-learning', page: r.coach, url: `/coach/monitoring/${ids.companyId}/learning`, all: true },
    { name: 'coach-monitoring-list', page: r.coach, url: '/coach/monitoring' },
  ];
  const all = [admin, company, fresh, r.coach];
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
        await sh.page.waitForTimeout(350);
        const overflow = await sh.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${sh.name} ${vp.name} has horizontal overflow`).toBeLessThanOrEqual(0);
        await sh.page.screenshot({ path: `${OUT}/${sh.name}--${vp.name}-${theme}.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
      }
    }
  }
  for (const p of all) await p.request.patch('/api/me/preferences', { data: { theme: 'light' }, headers: ORIGIN });
});
