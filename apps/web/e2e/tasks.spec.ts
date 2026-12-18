import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN, PDF, submittedCompany } from './company-helpers';
import { acceptedByAdmin, find, PROGRAM, roles, staff } from './admission-helpers';

/** Checkpoint 6.1 (b): program tasks, coach tasks, company submissions and reviews → docs/reviews/6.1b/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/6.1b');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];
const PROGRAM_TASKS = [
  { title: '[آزمایشی] تحلیل بازار هدف', description: '[آزمایشی] بازار هدف اول را با آمار گمرک، رقبا و قیمت‌های رایج تحلیل کنید.', deliverables: ['[آزمایشی] گزارش تحلیل بازار (PDF)', '[آزمایشی] جدول قیمت رقبا'], priority: 'high' },
  { title: '[آزمایشی] کاتالوگ صادراتی', description: '[آزمایشی] کاتالوگ انگلیسی محصولات با مشخصات فنی و بسته‌بندی.', deliverables: ['[آزمایشی] کاتالوگ PDF'], priority: 'normal' },
  { title: '[آزمایشی] برآورد قیمت تمام‌شده‌ی صادراتی', description: '[آزمایشی] قیمت FOB و CIF محصول اصلی را برآورد کنید.', deliverables: [], priority: 'normal' },
];
const esc = (s: string) => s.replace(/[[\]()]/g, '\\$&');

async function setProgramTasks(admin: Page, tasks: unknown[]) {
  const t = await (await admin.request.get(`/api/admin/programs/${PROGRAM}/tasks`, { headers: ORIGIN })).json();
  const keep = (t.tasks as { id: string; title: string }[]).filter((x) => !x.title.startsWith('[آزمایشی]')).map((x) => ({ ...x }));
  expect((await admin.request.put(`/api/admin/programs/${PROGRAM}/tasks`, { data: { tasks: [...keep, ...tasks], version: t.version }, headers: ORIGIN })).status()).toBe(200);
}

test.describe('tasks', () => {
  test('the admin defines the program tasks in the editor', async ({ browser }) => {
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    await setProgramTasks(admin, PROGRAM_TASKS.slice(0, 2));
    await admin.goto(`/admin/programs/${PROGRAM}`);
    await admin.getByRole('link', { name: /ویرایش وظایف/ }).click();
    await expect(admin.getByRole('heading', { name: 'وظایف برنامه', level: 1 })).toBeVisible();
    await admin.getByRole('button', { name: 'وظیفه‌ی تازه' }).click();
    const list = admin.getByRole('listitem', { name: 'وظیفه ۳', exact: true });
    await list.getByLabel('عنوان وظیفه').fill(PROGRAM_TASKS[2]!.title);
    await list.getByLabel('شرح و دستورالعمل').fill(PROGRAM_TASKS[2]!.description);
    await admin.getByRole('button', { name: 'ذخیره‌ی وظایف' }).click();
    await expect(admin.getByText('وظایف برنامه به‌روز شد.')).toBeVisible();
    const saved = await (await admin.request.get(`/api/admin/programs/${PROGRAM}/tasks`, { headers: ORIGIN })).json();
    expect(saved.tasks.at(-1)).toMatchObject({ title: PROGRAM_TASKS[2]!.title, priority: 'normal' });
  });

  test('a coach assigns a task, the company sends work, the coach asks for a revision and accepts', async ({ browser }) => {
    test.setTimeout(180_000);
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    await setProgramTasks(admin, PROGRAM_TASKS);
    const name = `[آزمایشی] شرکت تازه، وظیفه ${Date.now() % 100000}`;
    const company = (await submittedCompany(browser, name, true))!;
    const r = await roles(browser);
    const ids = await find(r.coach, name);

    // An applicant sees its admission work, not acceleration tasks.
    await company.goto('/workspace/tasks');
    await expect(company.getByRole('heading', { name: 'کارهای پذیرش' })).toBeVisible();

    await acceptedByAdmin(r, admin, ids);
    const coach = r.coach;
    await coach.goto(`/coach/monitoring/${ids.companyId}`);
    await coach.getByRole('link', { name: 'وظایف', exact: true }).click();
    await expect(coach.getByText('هنوز وظیفه‌ای محول نشده است')).toBeVisible();
    await coach.getByRole('button', { name: 'وظیفه‌ی تازه' }).click();
    const dialog = coach.getByRole('dialog');
    await dialog.getByLabel('از وظایف برنامه').selectOption({ label: PROGRAM_TASKS[0]!.title });
    await expect(dialog.getByLabel('عنوان')).toHaveValue(PROGRAM_TASKS[0]!.title);
    await dialog.getByLabel('مسئول').selectOption({ index: 1 });
    await dialog.locator('input[type=file]').setInputFiles({ name: 'راهنمای تحلیل بازار.pdf', mimeType: 'application/pdf', buffer: PDF });
    await expect(dialog.getByText('راهنمای تحلیل بازار.pdf')).toBeVisible();
    await dialog.getByRole('button', { name: 'محول کردن وظیفه' }).click();
    await expect(coach.getByRole('heading', { name: PROGRAM_TASKS[0]!.title, level: 1 })).toBeVisible();
    await expect(coach.getByText(`وظیفه‌ی «${PROGRAM_TASKS[0]!.title}» محول شد`)).toBeVisible();

    // The company sends its work.
    await company.goto('/workspace/tasks');
    await company.getByRole('link', { name: new RegExp(esc(PROGRAM_TASKS[0]!.title)) }).click();
    await expect(company.getByRole('link', { name: 'راهنمای تحلیل بازار.pdf' })).toBeVisible();
    await company.getByLabel('توضیح شما').fill('[آزمایشی] گزارش تحلیل بازار عراق و جدول قیمت رقبا پیوست شد.');
    await company.locator('#task-files').setInputFiles({ name: 'گزارش بازار عراق.pdf', mimeType: 'application/pdf', buffer: PDF });
    await expect(company.getByText('گزارش بازار عراق.pdf')).toBeVisible();
    await company.getByRole('button', { name: 'ارسال برای کوچ' }).click();
    await expect(company.getByRole('status').filter({ hasText: 'ارسال شد' })).toBeVisible();

    // The coach asks for a revision.
    await coach.goto('/coach/monitoring');
    await expect(coach.getByRole('heading', { name: 'تحویل‌های در انتظار بررسی' })).toBeVisible();
    await coach.goto(`/coach/monitoring/${ids.companyId}/tasks`);
    await expect(coach.getByRole('link', { name: 'وظایف ۱' })).toBeVisible();
    await coach.getByRole('link', { name: new RegExp(esc(PROGRAM_TASKS[0]!.title)) }).click();
    const feedback = coach.getByLabel('بازخورد برای شرکت');
    await expect(coach.getByRole('button', { name: 'درخواست اصلاح' })).toBeDisabled();
    await feedback.fill('[آزمایشی] سهم بازار سه رقیب اصلی را هم اضافه کنید.');
    await coach.getByRole('button', { name: 'درخواست اصلاح' }).click();
    await expect(coach.getByText('منتظر اصلاح شرکت').first()).toBeVisible();

    await company.reload();
    await expect(company.getByRole('status').filter({ hasText: 'درخواست اصلاح از کوچ برنامه' })).toBeVisible();
    await company.getByLabel('توضیح شما').fill('[آزمایشی] سهم بازار رقبا اضافه شد.');
    await company.getByRole('button', { name: 'ارسال برای کوچ' }).click();
    await expect(company.getByRole('listitem', { name: 'ارسال ۲' })).toBeVisible();

    await coach.reload();
    await coach.getByRole('button', { name: 'پذیرش و پایان وظیفه' }).click();
    await expect(coach.getByText('انجام شد', { exact: true }).first()).toBeVisible();
    await company.reload();
    await expect(company.getByRole('status').filter({ hasText: 'این وظیفه انجام شد' })).toBeVisible();
  });

  test('a level-1 company sees the gate; another company cannot open a task', async ({ browser }) => {
    const l1 = await staff(browser, ACCOUNTS.companyL1);
    await l1.goto('/workspace/tasks');
    await expect(l1.getByText('وظایف و گزارش‌ها بعد از ارسال درخواست پذیرش و شروع ارزیابی فعال می‌شوند.')).toBeVisible();
    expect((await l1.request.get('/api/workspace/company/tasks', { headers: ORIGIN })).status()).toBe(403);
    const mentor = await staff(browser, ACCOUNTS.mentor);
    expect((await mentor.request.get(`/api/coach/monitoring/00000000-0000-4000-8000-000000000001/tasks`, { headers: ORIGIN })).status()).toBe(403);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  await setProgramTasks(admin, PROGRAM_TASKS);
  const r = await roles(browser);
  const names = ['[آزمایشی] شرکت تازه، زعفران نمونه', '[آزمایشی] شرکت تازه، فرش دستباف نمونه'];
  const pages: Page[] = [];
  const ids = [];
  for (const n of names) {
    pages.push((await submittedCompany(browser, n, true))!);
    ids.push(await find(r.coach, n));
  }
  await acceptedByAdmin(r, admin, ids[0]!);
  const company = pages[0]!;
  const applicant = pages[1]!;
  const cid = ids[0]!.companyId;
  await r.coach.request.post(`/api/coach/admission/applications/${ids[1]!.applicationId}/requests`, { data: { body: '[آزمایشی] لطفاً گواهی ثبت شرکت و آخرین صورت‌های مالی را بارگذاری کنید.' }, headers: ORIGIN });

  // Tasks in every state.
  const pt = (await (await admin.request.get(`/api/admin/programs/${PROGRAM}/tasks`, { headers: ORIGIN })).json()).tasks as { id: string; title: string; description: string; deliverables: string[]; priority: string }[];
  const fromProgram = (i: number) => pt.find((x) => x.title === PROGRAM_TASKS[i]!.title)!;
  const team = await (await company.request.get('/api/workspace/company/team', { headers: ORIGIN })).json();
  const member = team.members[0].userId as string;
  const create = async (data: object) => {
    const res = await r.coach.request.post(`/api/coach/monitoring/${cid}/tasks`, { data, headers: ORIGIN });
    expect(res.status()).toBe(201);
    return (await res.json()) as { id: string };
  };
  const p0 = fromProgram(0);
  const market = await create({ programTaskId: p0.id, title: p0.title, description: p0.description, deliverables: p0.deliverables, priority: 'high', dueOn: '2027-01-25', assigneeId: member });
  const p1 = fromProgram(1);
  const catalog = await create({ programTaskId: p1.id, title: p1.title, description: p1.description, deliverables: p1.deliverables, priority: 'normal', dueOn: '2026-12-10' });
  const p2 = fromProgram(2);
  const price = await create({ programTaskId: p2.id, title: p2.title, description: p2.description, priority: 'normal', dueOn: '2027-02-15', assigneeId: member });
  await create({ title: '[آزمایشی] جلسه با نماینده‌ی محلی در بغداد', description: '[آزمایشی] با دو نماینده‌ی پیشنهادی جلسه‌ی آنلاین بگذارید و نتیجه را بنویسید.', priority: 'low' });
  const send = async (id: string, note: string) => {
    const f = await (await company.request.post(`/api/workspace/company/tasks/${id}/files?name=${encodeURIComponent('گزارش.pdf')}`, { data: PDF, headers: { ...ORIGIN, 'content-type': 'application/octet-stream' } })).json();
    const res = await company.request.post(`/api/workspace/company/tasks/${id}/submit`, { data: { note, fileIds: [f.id] }, headers: ORIGIN });
    expect(res.status()).toBe(200);
    return (await res.json()) as { submissionsList: { id: string }[] };
  };
  const review = async (id: string, submissionId: string, verdict: string, feedback: string) => {
    expect((await r.coach.request.post(`/api/coach/monitoring/${cid}/tasks/${id}/review`, { data: { submissionId, verdict, feedback }, headers: ORIGIN })).status()).toBe(200);
  };
  let s = await send(market.id, '[آزمایشی] گزارش تحلیل بازار عراق با آمار گمرک ۱۴۰۴ و جدول قیمت سه رقیب اصلی پیوست شد.');
  await review(market.id, s.submissionsList[0]!.id, 'revision', '[آزمایشی] گزارش خوبی است؛ سهم بازار هر رقیب و مسیر حمل را هم اضافه کنید.');
  s = await send(market.id, '[آزمایشی] سهم بازار رقبا و دو مسیر حمل (زمینی و دریایی) اضافه شد.');
  s = await send(price.id, '[آزمایشی] برآورد FOB و CIF برای بسته‌بندی ۵ و ۱۰ کیلویی پیوست شد.');
  await review(price.id, s.submissionsList[0]!.id, 'accepted', '[آزمایشی] دقیق و کامل؛ همین را مبنای مذاکره قرار دهید.');
  void catalog;

  const shots: { name: string; page: Page; url: string; all?: boolean }[] = [
    { name: 'admin-program-tasks', page: admin, url: `/admin/programs/${PROGRAM}/tasks`, all: true },
    { name: 'coach-tasks', page: r.coach, url: `/coach/monitoring/${cid}/tasks`, all: true },
    { name: 'coach-task-review', page: r.coach, url: `/coach/monitoring/${cid}/tasks/${market.id}`, all: true },
    { name: 'coach-monitoring', page: r.coach, url: '/coach/monitoring' },
    { name: 'coach-dashboard', page: r.coach, url: '/coach' },
    { name: 'company-tasks', page: company, url: '/workspace/tasks', all: true },
    { name: 'company-task', page: company, url: `/workspace/tasks/${catalog.id}`, all: true },
    { name: 'company-task-done', page: company, url: `/workspace/tasks/${price.id}` },
    { name: 'company-dashboard-tasks', page: company, url: '/workspace/dashboard' },
    { name: 'applicant-tasks', page: applicant, url: '/workspace/tasks' },
  ];
  const all = [admin, r.coach, company, applicant];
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
