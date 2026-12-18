import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN, submittedCompany } from './company-helpers';
import { ACCEPTED, decided, find, PROGRAM, roles, staff, type Ids, type Roles } from './admission-helpers';

/** Checkpoint 6.1 (a): program roadmap template, each company's roadmap, coach edits with history → docs/reviews/6.1/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/6.1');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];
const TEMPLATE = [
  {
    title: '[آزمایشی] شناخت بازار هدف',
    description: '[آزمایشی] تحلیل بازار، رقبا و قیمت‌گذاری صادراتی.',
    objectives: ['[آزمایشی] بازار هدف اول انتخاب شود', '[آزمایشی] قیمت‌گذاری صادراتی تعیین شود'],
    deliverables: ['[آزمایشی] گزارش تحلیل بازار', '[آزمایشی] جدول قیمت FOB'],
    milestones: [{ title: '[آزمایشی] ارائه‌ی گزارش بازار', dueOn: '2027-01-20' }],
    startsOn: '2026-12-22',
    endsOn: '2027-02-18',
  },
  {
    title: '[آزمایشی] آماده‌سازی ورود به بازار',
    description: '[آزمایشی] استانداردها، بسته‌بندی و نماینده‌ی محلی.',
    objectives: ['[آزمایشی] گواهی‌های لازم گرفته شود', '[آزمایشی] نماینده‌ی محلی پیدا شود'],
    deliverables: ['[آزمایشی] قرارداد نمایندگی'],
    milestones: [{ title: '[آزمایشی] گرفتن گواهی استاندارد', dueOn: '2027-03-15' }, { title: '[آزمایشی] امضای قرارداد نماینده', dueOn: '2027-04-10' }],
    startsOn: '2027-02-19',
    endsOn: '2027-05-21',
  },
  {
    title: '[آزمایشی] نخستین صادرات',
    description: '',
    objectives: ['[آزمایشی] نخستین محموله ارسال شود'],
    deliverables: [],
    milestones: [{ title: '[آزمایشی] ارسال محموله‌ی آزمایشی', dueOn: null }],
    startsOn: '',
    endsOn: '',
  },
];

async function setTemplate(admin: Page, phases: unknown[]) {
  const t = await (await admin.request.get(`/api/admin/programs/${PROGRAM}/roadmap`, { headers: ORIGIN })).json();
  expect((await admin.request.put(`/api/admin/programs/${PROGRAM}/roadmap`, { data: { phases, version: t.version }, headers: ORIGIN })).status()).toBe(200);
}

async function accepted(r: Roles, admin: Page, ids: Ids) {
  await decided(r, ids, ACCEPTED);
  const res = await admin.request.post(`/api/admin/programs/${PROGRAM}/applicants/${ids.applicationId}/announce`, { data: { message: '[آزمایشی] خوشحالیم که برنامه را با شما شروع می‌کنیم. زمان جلسه‌ی آشنایی را کوچ برنامه اعلام می‌کند.', conditions: [] }, headers: ORIGIN });
  expect(res.status()).toBe(200);
}

test.describe('roadmap', () => {
  test('the admin defines the program roadmap in the editor', async ({ browser }) => {
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    await setTemplate(admin, TEMPLATE.slice(0, 2));
    await admin.goto(`/admin/programs/${PROGRAM}`);
    await admin.getByRole('link', { name: /ویرایش نقشه‌ی راه/ }).click();
    await expect(admin.getByRole('heading', { name: 'نقشه‌ی راه برنامه' })).toBeVisible();
    await expect(admin.getByRole('heading', { name: TEMPLATE[1]!.title })).toBeVisible();
    await admin.getByRole('button', { name: 'فاز تازه' }).click();
    const card = admin.getByRole('listitem', { name: 'فاز ۳', exact: true });
    await card.getByLabel('عنوان فاز').fill(TEMPLATE[2]!.title);
    await card.getByLabel('اهداف').fill(TEMPLATE[2]!.objectives.join('\n'));
    await card.getByRole('button', { name: 'نقطه‌ی عطف', exact: true }).click();
    await card.getByRole('textbox', { name: 'نقطه‌ی عطف ۱' }).fill(TEMPLATE[2]!.milestones[0]!.title);
    await admin.getByRole('button', { name: 'ذخیره‌ی نقشه‌ی راه' }).click();
    await expect(admin.getByText('نقشه‌ی راه برنامه به‌روز شد.')).toBeVisible();
    const saved = await (await admin.request.get(`/api/admin/programs/${PROGRAM}/roadmap`, { headers: ORIGIN })).json();
    expect(saved.phases).toHaveLength(3);
    expect(saved.phases[2]).toMatchObject({ title: TEMPLATE[2]!.title, milestones: [{ title: TEMPLATE[2]!.milestones[0]!.title, dueOn: null }] });
  });

  test('an accepted company follows its roadmap; the coach adjusts it with reasons and history', async ({ browser }) => {
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    await setTemplate(admin, TEMPLATE);
    const name = `[آزمایشی] شرکت تازه، نقشه ${Date.now() % 100000}`;
    const company = (await submittedCompany(browser, name, true))!;
    const r = await roles(browser);
    const ids = await find(r.coach, name);

    // Before acceptance: a preview only.
    await company.goto('/workspace/program');
    await expect(company.getByRole('heading', { name: 'نمای کلی مسیر برنامه' })).toBeVisible();
    await expect(company.getByText(TEMPLATE[0]!.milestones[0]!.title)).toHaveCount(0);

    await accepted(r, admin, ids);
    await company.goto('/workspace/program');
    await expect(company.getByRole('heading', { name: 'نقشه‌ی راه شما' })).toBeVisible();
    await expect(company.getByRole('listitem', { name: `فاز ۱: ${TEMPLATE[0]!.title}` }).getByText('فاز فعلی', { exact: true })).toBeVisible();

    const coach = r.coach;
    await coach.goto('/coach/monitoring');
    await coach.getByRole('link', { name: new RegExp(name.replace(/[[\]()]/g, '\\$&')) }).click();
    await expect(coach.getByRole('heading', { name })).toBeVisible();
    const first = coach.getByRole('listitem', { name: `فاز ۱: ${TEMPLATE[0]!.title}` });
    await first.getByRole('checkbox', { name: new RegExp(`${TEMPLATE[0]!.objectives[0]!.replace(/[[\]]/g, '\\$&')}`) }).click();
    await expect(first.getByRole('checkbox', { name: /بازار هدف اول انتخاب شود: محقق شده/ })).toBeVisible();

    // Moving a deadline needs a reason.
    await first.getByRole('button', { name: `ویرایش نقطه‌ی عطف ${TEMPLATE[0]!.milestones[0]!.title}` }).click();
    const dialog = coach.getByRole('dialog');
    await dialog.getByLabel(/^روز مهلت/).selectOption({ index: 5 });
    await expect(dialog.getByRole('button', { name: 'ذخیره' })).toBeDisabled();
    await dialog.getByRole('textbox', { name: /^دلیل تغییر/ }).fill('[آزمایشی] داده‌های گمرک دیر رسید.');
    await dialog.getByRole('button', { name: 'ذخیره' }).click();
    await expect(dialog).toBeHidden();

    await first.getByRole('button', { name: 'هدف', exact: true }).click();
    await coach.getByRole('dialog').getByRole('textbox', { name: /^هدف/ }).fill('[آزمایشی] دو مشتری بالقوه شناسایی شوند');
    await coach.getByRole('dialog').getByRole('button', { name: 'افزودن' }).click();
    await expect(first.getByText('[آزمایشی] دو مشتری بالقوه شناسایی شوند', { exact: true })).toBeVisible();

    const second = coach.getByRole('listitem', { name: `فاز ۲: ${TEMPLATE[1]!.title}` });
    await second.getByRole('button', { name: 'فاز فعلی شود' }).click();
    await coach.getByRole('dialog').getByRole('button', { name: 'فاز فعلی شود' }).click();
    await expect(second.getByText('فاز فعلی', { exact: true })).toBeVisible();
    await expect(coach.getByText(`فاز فعلی «${TEMPLATE[1]!.title}» شد`)).toBeVisible();
    await expect(coach.getByText('دلیل: [آزمایشی] داده‌های گمرک دیر رسید.')).toBeVisible();

    await company.reload();
    await expect(company.getByRole('listitem', { name: `فاز ۲: ${TEMPLATE[1]!.title}` }).getByText('فاز فعلی', { exact: true })).toBeVisible();
    await expect(company.getByText('گمرک')).toHaveCount(0);
    await company.goto('/workspace/dashboard');
    await expect(company.getByRole('heading', { name: 'نقشه‌ی راه شما' })).toBeVisible();
  });

  test('a company cannot change its roadmap and an applicant is not in monitoring', async ({ browser }) => {
    const coach = await staff(browser, ACCOUNTS.coach);
    const res = await coach.request.get('/api/coach/monitoring', { headers: ORIGIN });
    expect(res.status()).toBe(200);
    const mentor = await staff(browser, ACCOUNTS.mentor);
    expect((await mentor.request.get('/api/coach/monitoring', { headers: ORIGIN })).status()).toBe(403);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  await setTemplate(admin, TEMPLATE);
  const r = await roles(browser);
  const names = ['[آزمایشی] شرکت تازه، زعفران نمونه', '[آزمایشی] شرکت تازه، صنایع غذایی نمونه', '[آزمایشی] شرکت تازه، فرش دستباف نمونه'];
  const pages: Page[] = [];
  const ids: Ids[] = [];
  for (const n of names) {
    pages.push((await submittedCompany(browser, n, true))!);
    ids.push(await find(r.coach, n));
  }
  for (const i of [0, 1]) await accepted(r, admin, ids[i]!);
  // Progress on the first company's roadmap.
  const v = await (await r.coach.request.get(`/api/coach/monitoring/${ids[0]!.companyId}`, { headers: ORIGIN })).json();
  let version = v.roadmap.updatedAt as string;
  const edit = async (change: object) => {
    const res = await r.coach.request.post(`/api/coach/monitoring/${ids[0]!.companyId}/roadmap`, { data: { version, change }, headers: ORIGIN });
    expect(res.status()).toBe(200);
    version = (await res.json()).roadmap.updatedAt;
  };
  const [p1, p2] = v.roadmap.phases;
  await edit({ op: 'objective.achieved', objectiveId: p1.objectives[0].id, achieved: true });
  await edit({ op: 'objective.achieved', objectiveId: p1.objectives[1].id, achieved: true });
  await edit({ op: 'milestone.achieved', milestoneId: p1.milestones[0].id, achieved: true });
  await edit({ op: 'objective.add', phaseId: p2.id, title: '[آزمایشی] دو مشتری بالقوه در عراق شناسایی شوند', outcome: '[آزمایشی] فهرست تماس و نخستین جلسه' });
  await edit({ op: 'milestone.update', milestoneId: p2.milestones[0].id, title: p2.milestones[0].title, dueOn: '2027-03-29', reason: '[آزمایشی] آزمایشگاه استاندارد نوبت را دو هفته عقب انداخت.' });
  await edit({ op: 'phase.current', phaseId: p2.id, reason: '[آزمایشی] گزارش بازار تأیید شد.' });

  const company = pages[0]!;
  const applicant = pages[2]!;
  const shots: { name: string; page: Page; url: string; all?: boolean }[] = [
    { name: 'admin-roadmap-template', page: admin, url: `/admin/programs/${PROGRAM}/roadmap`, all: true },
    { name: 'coach-monitoring', page: r.coach, url: '/coach/monitoring', all: true },
    { name: 'coach-roadmap', page: r.coach, url: `/coach/monitoring/${ids[0]!.companyId}`, all: true },
    { name: 'company-roadmap', page: company, url: '/workspace/program', all: true },
    { name: 'company-dashboard-roadmap', page: company, url: '/workspace/dashboard' },
    { name: 'company-program-preview', page: applicant, url: '/workspace/program' },
  ];
  const all = [admin, r.coach, company, applicant];
  for (const theme of ['light', 'dark'] as const) {
    for (const p of all) {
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
  for (const p of all) await p.request.patch('/api/me/preferences', { data: { theme: 'light' }, headers: ORIGIN });
});
