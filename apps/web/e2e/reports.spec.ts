import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN, PDF, submittedCompany } from './company-helpers';
import { acceptedByAdmin, find, PROGRAM, roles, staff } from './admission-helpers';

/** Checkpoint 6.1 (c): reporting activities, company reports and coach reviews → docs/reviews/6.1c/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/6.1c');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];
/** Tehran day n days from now. */
const day = (n: number) => new Date(Date.now() + 3.5 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);
const REMINDERS = { enabled: true, daysBefore: 3, repeat: true, intervalDays: 2, count: 3, notifyCoachOverdue: true, stopOn: null };

async function reportForm(admin: Page): Promise<string> {
  const r = await (await admin.request.get(`/api/admin/programs/${PROGRAM}/reports`, { headers: ORIGIN })).json();
  return (r.forms as { purpose: string; latest: { versionId: string } }[]).find((f) => f.purpose === 'company_report')!.latest.versionId;
}

/** Replaces the program's test reporting activities, keeping any real ones. */
async function setReports(admin: Page, activities: object[]) {
  const r = await (await admin.request.get(`/api/admin/programs/${PROGRAM}/reports`, { headers: ORIGIN })).json();
  const keep = (r.activities as { id: string; title: string; description: string; formVersionId: string; submitter: string; schedule: object; reminders: object }[])
    .filter((x) => !x.title.startsWith('[آزمایشی]'))
    .map(({ id, title, description, formVersionId, submitter, schedule, reminders }) => ({ id, title, description, formVersionId, submitter, schedule, reminders }));
  const res = await admin.request.put(`/api/admin/programs/${PROGRAM}/reports`, { data: { activities: [...keep, ...activities], version: r.version }, headers: ORIGIN });
  expect(res.status(), await res.text()).toBe(200);
}

async function activities(admin: Page) {
  const form = await reportForm(admin);
  return [
    { title: '[آزمایشی] گزارش ماهانه‌ی پیشرفت', description: '[آزمایشی] کارهای انجام‌شده، نتیجه‌ها و موانع ماه را گزارش کنید.', formVersionId: form, submitter: 'any', schedule: { kind: 'recurring', firstDueOn: day(7), every: 'month', endOn: day(180) }, reminders: REMINDERS },
    { title: '[آزمایشی] گزارش هفتگی بازاریابی', description: '', formVersionId: form, submitter: 'any', schedule: { kind: 'recurring', firstDueOn: day(3), every: 'week', endOn: day(60) }, reminders: { ...REMINDERS, daysBefore: 1, repeat: false } },
    { title: '[آزمایشی] گزارش میان‌دوره', description: '[آزمایشی] جمع‌بندی سه ماه اول برنامه.', formVersionId: form, submitter: 'owner', schedule: { kind: 'once', dueOn: day(20) }, reminders: REMINDERS },
  ];
}

const keyOf = (r: { activityId: string; dueOn: string }) => `${r.activityId}~${r.dueOn}`;

test.describe('reports', () => {
  test('the admin schedules a periodic report in the editor', async ({ browser }) => {
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    await setReports(admin, (await activities(admin)).slice(0, 1));
    await admin.goto(`/admin/programs/${PROGRAM}`);
    await admin.getByRole('link', { name: /ویرایش گزارش‌ها/ }).click();
    await expect(admin.getByRole('heading', { name: 'گزارش‌های دوره‌ای', level: 1 })).toBeVisible();
    const count = await admin.getByRole('listitem', { name: /^گزارش / }).count();
    await admin.getByRole('button', { name: 'گزارش تازه' }).click();
    const item = admin.getByRole('listitem', { name: `گزارش ${(count + 1).toLocaleString('fa-IR')}`, exact: true });
    await item.getByLabel('عنوان گزارش').fill('[آزمایشی] گزارش یک‌باره‌ی نمایشگاه');
    await item.getByRole('radio', { name: 'یک‌باره' }).check();
    await item.getByLabel('روز مهلت ارسال').selectOption({ index: 10 });
    await item.getByLabel('ماه مهلت ارسال').selectOption({ index: 6 });
    await item.getByLabel('سال مهلت ارسال').selectOption({ index: 3 });
    await expect(item.getByText(/^یک دوره، مهلت/)).toBeVisible();
    await item.getByRole('checkbox', { name: 'تکرار شود' }).uncheck();
    await expect(item.getByText(/^یادآور ۳ روز قبل از مهلت؛/)).toBeVisible();
    await admin.getByRole('button', { name: 'ذخیره‌ی گزارش‌ها' }).click();
    await expect(admin.getByText('گزارش‌های برنامه به‌روز شد.')).toBeVisible();
    const saved = await (await admin.request.get(`/api/admin/programs/${PROGRAM}/reports`, { headers: ORIGIN })).json();
    expect(saved.activities.at(-1)).toMatchObject({ title: '[آزمایشی] گزارش یک‌باره‌ی نمایشگاه', schedule: { kind: 'once' }, reminders: { repeat: false, count: 1 }, periods: 1 });
  });

  test('the company fills and sends a report; the coach asks for a revision and gives the final outcome', async ({ browser }) => {
    test.setTimeout(180_000);
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    await setReports(admin, await activities(admin));
    const name = `[آزمایشی] شرکت تازه، گزارش ${Date.now() % 100000}`;
    const company = (await submittedCompany(browser, name, true))!;
    const r = await roles(browser);
    const ids = await find(r.coach, name);
    await acceptedByAdmin(r, admin, ids);

    await company.goto('/workspace/tasks');
    await company.getByRole('link', { name: /گزارش‌های دوره‌ای/ }).click();
    await expect(company).toHaveURL(/\/workspace\/tasks\/reports$/);
    await company.getByRole('link', { name: /\[آزمایشی\] گزارش ماهانه‌ی پیشرفت/ }).click();
    await expect(company.getByRole('heading', { name: 'فرم گزارش' })).toBeVisible();
    await company.getByLabel(/کارهای انجام‌شده در این دوره/).fill('[آزمایشی] در دو نمایشگاه شرکت کردیم و با ۱۲ خریدار گفتگو شد.');
    await company.getByRole('button', { name: 'ذخیره‌ی پیش‌نویس' }).click();
    await expect(company.getByText('هر وقت آماده بود، گزارش را بفرستید.')).toBeVisible();
    await company.getByRole('button', { name: 'ارسال گزارش' }).click();
    await expect(company.getByRole('alert').filter({ hasText: 'پیش‌نویس ذخیره شد' })).toBeVisible();
    await company.getByLabel(/چالش‌ها و موانع/).fill('[آزمایشی] ترخیص نمونه‌ها از گمرک دو هفته طول کشید.');
    await company.locator('#rep-rpdocs').setInputFiles({ name: 'بازدید.pdf', mimeType: 'application/pdf', buffer: PDF });
    await expect(company.getByText('بازدید.pdf')).toBeVisible();
    await company.getByRole('button', { name: 'ارسال گزارش' }).click();
    await expect(company.getByRole('status').filter({ hasText: 'گزارش ارسال شد' })).toBeVisible();

    // The coach finds it in the queue, asks for a revision, then gives the final outcome.
    const coach = r.coach;
    await coach.goto(`/coach/monitoring/${ids.companyId}/reports`);
    await coach.getByRole('link', { name: /\[آزمایشی\] گزارش ماهانه‌ی پیشرفت/ }).click();
    await expect(coach.getByRole('heading', { name: /آخرین ارسال/ })).toBeVisible();
    await expect(coach.getByText('بازدید.pdf')).toBeVisible();
    await coach.getByLabel('بازخورد برای شرکت').fill('[آزمایشی] نتیجه‌ی گفتگوها را با تعداد سفارش احتمالی بنویسید.');
    await coach.getByRole('button', { name: 'درخواست اصلاح' }).click();
    await expect(coach.getByRole('status').filter({ hasText: 'منتظر اصلاح شرکت' })).toBeVisible();

    await company.reload();
    await expect(company.getByRole('status').filter({ hasText: 'درخواست اصلاح از کوچ برنامه' })).toBeVisible();
    await expect(company.getByLabel(/چالش‌ها و موانع/)).toHaveValue('[آزمایشی] ترخیص نمونه‌ها از گمرک دو هفته طول کشید.');
    await company.getByLabel(/تعداد مشتریان بالقوه/).fill('3');
    await company.getByRole('button', { name: 'ارسال گزارش' }).click();
    await expect(company.getByRole('status').filter({ hasText: 'گزارش ارسال شد' })).toBeVisible();

    await coach.reload();
    await coach.getByRole('button', { name: 'تأیید نهایی' }).click();
    await expect(coach.getByRole('status').filter({ hasText: 'تأیید نهایی شد' })).toBeVisible();
    await company.reload();
    await expect(company.getByRole('status').filter({ hasText: 'گزارش تأیید شد' })).toBeVisible();
    await expect(company.getByRole('listitem', { name: 'ارسال ۲' })).toBeVisible();
  });

  test('applicants and other roles cannot reach reports', async ({ browser }) => {
    const l1 = await staff(browser, ACCOUNTS.companyL1);
    expect((await l1.request.get('/api/workspace/company/reports', { headers: ORIGIN })).status()).toBe(403);
    const mentor = await staff(browser, ACCOUNTS.mentor);
    expect((await mentor.request.get('/api/coach/monitoring/00000000-0000-4000-8000-000000000001/reports', { headers: ORIGIN })).status()).toBe(403);
    const coach = await staff(browser, ACCOUNTS.coach);
    expect((await coach.request.put(`/api/admin/programs/${PROGRAM}/reports`, { data: { activities: [], version: '' }, headers: ORIGIN })).status()).toBe(403);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  await setReports(admin, await activities(admin));
  const r = await roles(browser);
  const name = '[آزمایشی] شرکت تازه، پسته‌ی نمونه';
  const company = (await submittedCompany(browser, name, true))!;
  const ids = await find(r.coach, name);
  await acceptedByAdmin(r, admin, ids);
  const cid = ids.companyId;

  const list = await (await company.request.get('/api/workspace/company/reports', { headers: ORIGIN })).json();
  const row = (t: string) => list.reports.find((x: { activityTitle: string }) => x.activityTitle === t);
  const monthly = keyOf(row('[آزمایشی] گزارش ماهانه‌ی پیشرفت'));
  const weekly = keyOf(row('[آزمایشی] گزارش هفتگی بازاریابی'));
  const once = keyOf(row('[آزمایشی] گزارش میان‌دوره'));
  const file = await (await company.request.post(`/api/workspace/company/reports/${monthly}/files?field=rpdocs&name=${encodeURIComponent('بازدید نمایشگاه بغداد.pdf')}`, { data: PDF, headers: { ...ORIGIN, 'content-type': 'application/octet-stream' } })).json();
  const send = async (key: string, answers: object) => {
    const cur = await (await company.request.get(`/api/workspace/company/reports/${key}`, { headers: ORIGIN })).json();
    const res = await company.request.post(`/api/workspace/company/reports/${key}/submit`, { data: { answers, version: cur.version }, headers: ORIGIN });
    expect(res.status(), await res.text()).toBe(200);
    return (await res.json()) as { submissionsList: { id: string }[] };
  };
  const review = async (key: string, submissionId: string, verdict: string, feedback: string) => {
    expect((await r.coach.request.post(`/api/coach/monitoring/${cid}/reports/${key}/review`, { data: { submissionId, verdict, feedback }, headers: ORIGIN })).status()).toBe(200);
  };
  const monthlyAnswers = { rpdone: '[آزمایشی] در نمایشگاه بغداد غرفه داشتیم، با ۱۲ خریدار گفتگو شد و برای ۳ نمونه‌ی رایگان درخواست گرفتیم.', rpblock: '[آزمایشی] ترخیص نمونه‌ها از گمرک مرزی دو هفته طول کشید.', rpleads: 12, rpdocs: [file.id] };
  let s = await send(monthly, monthlyAnswers);
  await review(monthly, s.submissionsList[0]!.id, 'revision', '[آزمایشی] گزارش خوبی است؛ تعداد سفارش احتمالی و ارزش تقریبی آن را هم بنویسید.');
  s = await send(monthly, { ...monthlyAnswers, rpdone: `${monthlyAnswers.rpdone} [آزمایشی] دو سفارش احتمالی به ارزش تقریبی ۴۰ هزار دلار.` });
  s = await send(weekly, { rpdone: '[آزمایشی] کاتالوگ انگلیسی برای ۲۰ واردکننده فرستاده شد.', rpblock: '[آزمایشی] پاسخ ایمیل‌ها کند است.', rpleads: 4 });
  await review(weekly, s.submissionsList[0]!.id, 'accepted', '[آزمایشی] دقیق و کامل.');
  await company.request.put(`/api/workspace/company/reports/${once}`, { data: { answers: { rpdone: '[آزمایشی] پیش‌نویس جمع‌بندی سه ماه اول…' }, version: null }, headers: ORIGIN });

  const shots: { name: string; page: Page; url: string; all?: boolean }[] = [
    { name: 'admin-program-reports', page: admin, url: `/admin/programs/${PROGRAM}/reports`, all: true },
    { name: 'coach-reports', page: r.coach, url: `/coach/monitoring/${cid}/reports`, all: true },
    { name: 'coach-report-review', page: r.coach, url: `/coach/monitoring/${cid}/reports/${monthly}`, all: true },
    { name: 'coach-dashboard', page: r.coach, url: '/coach' },
    { name: 'company-reports', page: company, url: '/workspace/tasks/reports', all: true },
    { name: 'company-report-form', page: company, url: `/workspace/tasks/reports/${once}`, all: true },
    { name: 'company-report-accepted', page: company, url: `/workspace/tasks/reports/${weekly}` },
    { name: 'company-report-sent', page: company, url: `/workspace/tasks/reports/${monthly}` },
    { name: 'company-dashboard-reports', page: company, url: '/workspace/dashboard' },
  ];
  const all = [admin, r.coach, company];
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
        await sh.page.evaluate(() => window.scrollTo(0, 0));
        await sh.page.waitForTimeout(350);
        const overflow = await sh.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${sh.name} ${vp.name} has horizontal overflow`).toBeLessThanOrEqual(0);
        await sh.page.screenshot({ path: `${OUT}/${sh.name}--${vp.name}-${theme}.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
      }
    }
  }
  for (const p of all) await p.request.patch('/api/me/preferences', { data: { theme: 'light' }, headers: ORIGIN });
});
