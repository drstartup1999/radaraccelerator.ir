import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { accepted, post } from './calendar-helpers';
import { ORIGIN } from './company-helpers';
import { PROGRAM, roles, staff } from './admission-helpers';

/** Checkpoint 6.5b: project and performance evaluation by the council (P-54) → docs/reviews/6.5b/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/6.5b');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];
const FORM = '[آزمایشی] فرم ارزیابی پروژه و عملکرد';
const esc = (s: string) => s.replace(/[[\]()]/g, '\\$&');
const fa = (v: number) => String(v).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]!);
const HIGH = { 'دستیابی به نتیجه‌ی موردانتظار': 5, 'کیفیت تحویل‌ها': 4, 'پایبندی به زمان‌بندی': 3, 'عملکرد تیم': 4 };

/** The admin picks the seeded test form for the program (through the page). */
async function pickForm(admin: Page) {
  await admin.goto(`/admin/programs/${PROGRAM}/evaluations`);
  await expect(admin.getByRole('heading', { name: 'ارزیابی پروژه و عملکرد', level: 1 })).toBeVisible();
  const select = admin.locator('#pe-form');
  const option = await select.locator('option', { hasText: FORM }).first().getAttribute('value');
  if ((await select.inputValue()) !== option) {
    await select.selectOption(option!);
    await admin.getByRole('button', { name: 'ذخیره', exact: true }).click();
    await expect(admin.getByRole('status').filter({ hasText: 'ذخیره شد.' })).toBeVisible();
  }
}

/** An achieved milestone on the company's roadmap, through the coach's roadmap API. */
async function achieved(coach: Page, companyId: string, title: string): Promise<void> {
  let v = await (await coach.request.get(`/api/coach/monitoring/${companyId}`, { headers: ORIGIN })).json();
  const edit = async (change: object) => {
    v = await post(coach, `/api/coach/monitoring/${companyId}/roadmap`, { version: v.roadmap?.updatedAt ?? '', change }, 200);
  };
  if (!v.roadmap) await edit({ op: 'start' });
  if (!v.roadmap.phases.length) await edit({ op: 'phase.add', title: '[آزمایشی] ورود به بازار هدف', description: '', deliverables: ['[آزمایشی] گزارش بازار'], startsOn: '', endsOn: '' });
  await edit({ op: 'milestone.add', phaseId: v.roadmap.phases[0].id, title, dueOn: null });
  const m = v.roadmap.phases[0].milestones.find((x: { title: string }) => x.title === title);
  await edit({ op: 'milestone.achieved', milestoneId: m.id, achieved: true });
}

async function request(coach: Page, companyId: string, summary: string): Promise<string> {
  await coach.goto(`/coach/monitoring/${companyId}/evaluations`);
  await expect(coach.getByRole('heading', { name: 'درخواست ارزیابی از شورا' })).toBeVisible();
  await coach.locator('#pe-summary').fill(summary);
  await coach.locator('#pe-note').fill('[آزمایشی] لطفاً کیفیت تحویل‌ها و پایبندی به زمان‌بندی را هم بسنجید.');
  await coach.getByRole('button', { name: 'فرستادن به شورا' }).click();
  await expect(coach).toHaveURL(/\/evaluations\/[0-9a-f-]{36}$/);
  return coach.url().split('/').at(-1)!;
}

async function review(page: Page, id: string, scores: Record<string, number>, comment: string) {
  await page.goto(`/council/projects/${id}`);
  await page.getByRole('button', { name: /^(شروع ارزیابی|ادامه‌ی ارزیابی من)$/ }).click();
  await expect(page).toHaveURL(/\/council\/projects\/reviews\//);
  for (const [label, v] of Object.entries(scores)) await page.getByRole('radiogroup', { name: new RegExp(esc(label)) }).getByRole('radio', { name: fa(v) }).check();
  await page.locator('#pr-comment').fill(comment);
  await page.getByRole('button', { name: 'ثبت نهایی ارزیابی' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'ثبت نهایی' }).click();
  await expect(page.getByText('ارزیابی شما ثبت شد')).toBeVisible();
}

test.describe('project evaluation', () => {
  test('a coach asks after a milestone, each council member reviews alone, the result is averaged and stays internal', async ({ browser }) => {
    test.setTimeout(300_000);
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    const r = await roles(browser);
    await pickForm(admin);
    const { company, ids } = await accepted(browser, r, admin, '[آزمایشی] شرکت ارزیابی پروژه');
    await achieved(r.coach, ids.companyId, '[آزمایشی] نخستین محموله‌ی صادراتی');
    const id = await request(r.coach, ids.companyId, '[آزمایشی] نخستین محموله به دبی رسید، قرارداد نماینده امضا شد و کاتالوگ انگلیسی تحویل شد.');
    await expect(r.coach.getByRole('button', { name: 'لغو درخواست' })).toBeVisible();

    await r.council.goto('/council/projects');
    await expect(r.council.getByRole('link', { name: '[آزمایشی] شرکت ارزیابی پروژه' }).first()).toBeVisible();
    await review(r.council, id, HIGH, '[آزمایشی] نتیجه خوب بود و تحویل‌ها کامل؛ زمان‌بندی را دقیق‌تر کنند.');
    // Independence: the second member sees progress, not the first member's score.
    await r.second.goto(`/council/projects/${id}`);
    await expect(r.second.getByText('۱ از ۲ عضو ثبت کرده‌اند')).toBeVisible();
    await expect(r.second.getByText('ارزیابی هر عضو')).toHaveCount(0);
    await review(r.second, id, { 'دستیابی به نتیجه‌ی موردانتظار': 3, 'کیفیت تحویل‌ها': 4, 'پایبندی به زمان‌بندی': 5, 'عملکرد تیم': 2 }, '[آزمایشی] تحویل‌ها خوب بود اما تیم باید تقویت شود.');

    await r.coach.goto(`/coach/monitoring/${ids.companyId}/evaluations/${id}`);
    await expect(r.coach.getByRole('heading', { name: 'نتیجه‌ی ارزیابی شورا' })).toBeVisible();
    await expect(r.coach.getByText('۳٫۸۳').first()).toBeVisible();
    // The company never sees it.
    await company.goto('/workspace/performance');
    await expect(company.getByText('نخستین محموله‌ی صادراتی')).toHaveCount(0);
    const res = await company.request.get(`/api/coach/monitoring/${ids.companyId}/evaluations`, { headers: ORIGIN });
    expect(res.status()).toBe(403);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  const r = await roles(browser);
  await pickForm(admin);
  const a = await accepted(browser, r, admin, '[آزمایشی] شرکت صادراتی زعفران نمونه');
  const b = await accepted(browser, r, admin, '[آزمایشی] شرکت صادراتی پسته‌ی نمونه');
  await achieved(r.coach, a.ids.companyId, '[آزمایشی] نخستین محموله به امارات');
  await achieved(r.coach, a.ids.companyId, '[آزمایشی] حضور در نمایشگاه دبی');
  await achieved(r.coach, b.ids.companyId, '[آزمایشی] ثبت برند در عراق');
  const done = await request(r.coach, a.ids.companyId, '[آزمایشی] نخستین محموله به دبی رسید، قرارداد نماینده امضا شد و کاتالوگ انگلیسی تحویل شد.');
  await review(r.council, done, HIGH, '[آزمایشی] نتیجه خوب بود و تحویل‌ها کامل؛ زمان‌بندی را دقیق‌تر کنند.');
  await review(r.second, done, { 'دستیابی به نتیجه‌ی موردانتظار': 4, 'کیفیت تحویل‌ها': 4, 'پایبندی به زمان‌بندی': 4, 'عملکرد تیم': 3 }, '[آزمایشی] کار در حد انتظار بود؛ تیم فروش باید تقویت شود.');
  const open = await request(r.coach, a.ids.companyId, '[آزمایشی] غرفه در نمایشگاه دبی برپا شد و ۲۳ مذاکره‌ی تجاری ثبت شد.');
  const other = await request(r.coach, b.ids.companyId, '[آزمایشی] برند در عراق ثبت شد و نماینده‌ی رسمی معرفی شد.');
  await review(r.second, other, { 'دستیابی به نتیجه‌ی موردانتظار': 4, 'کیفیت تحویل‌ها': 3, 'پایبندی به زمان‌بندی': 4, 'عملکرد تیم': 4 }, '[آزمایشی] ثبت برند به‌موقع انجام شد.');
  // The open request: the first member has a draft in progress.
  await r.council.goto(`/council/projects/${open}`);
  await r.council.getByRole('button', { name: 'شروع ارزیابی' }).click();
  await expect(r.council).toHaveURL(/\/council\/projects\/reviews\//);
  const reviewUrl = new URL(r.council.url()).pathname;
  await r.council.getByRole('radiogroup', { name: /دستیابی به نتیجه/ }).getByRole('radio', { name: fa(4) }).check();
  await r.council.getByRole('button', { name: 'ذخیره‌ی پیش‌نویس' }).click();
  await expect(r.council.getByText(/^ذخیره‌شده/)).toBeVisible();

  const shots: { name: string; page: Page; url: string; all?: boolean }[] = [
    { name: 'council-queue', page: r.council, url: '/council/projects', all: true },
    { name: 'council-file-result', page: r.council, url: `/council/projects/${done}`, all: true },
    { name: 'council-review', page: r.council, url: reviewUrl, all: true },
    { name: 'council-file-open', page: r.second, url: `/council/projects/${open}` },
    { name: 'council-done', page: r.council, url: '/council/projects?filter=done' },
    { name: 'coach-evaluations', page: r.coach, url: `/coach/monitoring/${a.ids.companyId}/evaluations`, all: true },
    { name: 'coach-file', page: r.coach, url: `/coach/monitoring/${a.ids.companyId}/evaluations/${open}` },
    { name: 'admin-evaluations', page: admin, url: `/admin/programs/${PROGRAM}/evaluations`, all: true },
    { name: 'admin-file-close', page: admin, url: `/admin/programs/${PROGRAM}/evaluations/${other}` },
  ];
  const all = [r.council, r.second, r.coach, admin];
  for (const theme of ['light', 'dark'] as const) {
    for (const p of all) {
      await p.request.patch('/api/me/preferences', { data: { theme, calendar: 'jalali' }, headers: ORIGIN });
      await p.context().addCookies([{ name: 'radar_theme', value: theme, url: 'http://localhost:3000' }]);
    }
    for (const vp of VIEWPORTS) {
      for (const sh of shots) {
        if (!sh.all && !(theme === 'light' && (vp.name === 'desktop' || vp.name === 'mobile'))) continue;
        await sh.page.setViewportSize({ width: vp.width, height: vp.height });
        await sh.page.goto(sh.url);
        await sh.page.waitForLoadState('networkidle');
        await sh.page.evaluate(() => document.fonts.ready);
        await sh.page.waitForTimeout(300);
        const overflow = await sh.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${sh.name} ${vp.name} has horizontal overflow`).toBeLessThanOrEqual(0);
        await sh.page.screenshot({ path: `${OUT}/${sh.name}--${vp.name}-${theme}.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
      }
    }
  }
  // The admin's close dialog, once.
  await admin.setViewportSize({ width: 1440, height: 900 });
  await admin.request.patch('/api/me/preferences', { data: { theme: 'light', calendar: 'jalali' }, headers: ORIGIN });
  await admin.context().addCookies([{ name: 'radar_theme', value: 'light', url: 'http://localhost:3000' }]);
  await admin.goto(`/admin/programs/${PROGRAM}/evaluations/${other}`);
  await admin.getByRole('button', { name: 'بستن با ارزیابی‌های ثبت‌شده' }).click();
  await admin.locator('#ev-close-reason').fill('[آزمایشی] عضو دوم شورا تا پایان ماه در سفر است.');
  await admin.screenshot({ path: `${OUT}/admin-close-dialog--desktop-light.jpg`, type: 'jpeg', quality: 80 });
  for (const p of all) await p.request.patch('/api/me/preferences', { data: { theme: 'light', calendar: 'jalali' }, headers: ORIGIN });
});
