import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { accepted, at, day, post, seedCalendar, type Options, type Type } from './calendar-helpers';
import { ORIGIN, submittedCompany } from './company-helpers';
import { PROGRAM, roles, staff } from './admission-helpers';

/** Checkpoint 6.3b: calendars of the company, mentor/evaluator and council workspaces, and dashboard cards → docs/reviews/6.3b/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/6.3b');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

/** The 6.3 test week plus an evaluation session and a council interview with the evaluator and council member. */
async function seedWorkspaces(admin: Page, coach: Page, companyId: string, others: string[]) {
  const seeded = await seedCalendar(admin, coach, companyId, others);
  const types = (await (await admin.request.get('/api/admin/calendar/types', { headers: ORIGIN })).json()) as Type[];
  const type = (key: string) => types.find((t) => t.key === key)!.id;
  const opts = (await (await admin.request.get('/api/admin/calendar/options', { headers: ORIGIN })).json()) as Options;
  const person = (role: string) => opts.people.find((p) => p.role.includes(role) && p.programIds.includes(PROGRAM))!.id;
  const [evaluator, council, coachId] = [person('ارزیاب'), person('عضو شورا'), person('کوچ')];
  await post(admin, '/api/admin/calendar/events', { programId: PROGRAM, companyId, title: '[آزمایشی] ارزیابی زبان تیم', typeId: type('language_evaluation'), startsAt: at(day(2), '10:00'), endsAt: at(day(2), '11:00'), participantIds: [evaluator], meetingUrl: 'https://meet.example.com/radar-language', acknowledgeConflicts: true });
  const interview = await post(admin, '/api/admin/calendar/events', { programId: PROGRAM, companyId, title: '[آزمایشی] مصاحبه‌ی نهایی با شورا', typeId: type('council_interview'), startsAt: at(day(6), '09:00'), endsAt: at(day(6), '10:30'), responsibleId: coachId, participantIds: [council, evaluator], location: '[آزمایشی] اتاق بازرگانی اصفهان، سالن شورا', acknowledgeConflicts: true });
  await post(admin, '/api/admin/calendar/events', { programId: PROGRAM, title: '[آزمایشی] ارزیابی پروژه‌ها، دوره‌ی پاییز', typeId: type('project_evaluation'), startsAt: at(day(10), '14:00'), endsAt: at(day(10), '17:00'), participantIds: [council], acknowledgeConflicts: true });
  return { ...seeded, interview: interview.id };
}

test.describe('workspace calendars', () => {
  test('a company sees its own meetings and plans a team meeting; mentor, evaluator and council see theirs', async ({ browser }) => {
    test.setTimeout(300_000);
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    const r = await roles(browser);
    const { company, ids } = await accepted(browser, r, admin, '[آزمایشی] شرکت تقویم شرکت');
    const other = await accepted(browser, r, admin, '[آزمایشی] شرکت همسایه‌ی کلاس');
    const { interview } = await seedWorkspaces(admin, r.coach, ids.companyId, [other.ids.companyId]);

    await company.goto(`/workspace/communication?view=agenda&date=${day(0)}`);
    await expect(company.getByRole('heading', { name: 'ارتباطات و منتورینگ', level: 1 })).toBeVisible();
    await company.getByRole('link', { name: /کلاس قیمت‌گذاری صادراتی/ }).first().click();
    await expect(company.getByRole('heading', { name: '[آزمایشی] کلاس قیمت‌گذاری صادراتی', level: 1 })).toBeVisible();
    await expect(company.getByText('[آزمایشی] شرکت همسایه‌ی کلاس')).toHaveCount(0);

    await company.goto('/workspace/communication/new');
    await expect(company.getByLabel('مسئول رویداد')).toHaveCount(0);
    await expect(company.getByLabel('یادداشت داخلی')).toHaveCount(0);
    await company.getByLabel('عنوان رویداد').fill('[آزمایشی] جلسه‌ی داخلی تیم صادرات');
    await company.getByLabel('نوع رویداد').selectOption({ label: 'سایر جلسه‌ها و رویدادها' });
    await company.getByLabel('ساعت شروع', { exact: true }).selectOption('18');
    await company.getByLabel('ساعت پایان', { exact: true }).selectOption('19');
    await company.getByRole('checkbox', { name: /کوچ آزمایشی/ }).check();
    await company.getByRole('button', { name: 'ساختن رویداد' }).click();
    await expect(company.getByRole('heading', { name: '[آزمایشی] جلسه‌ی داخلی تیم صادرات', level: 1 })).toBeVisible();
    await expect(company.getByRole('link', { name: 'ویرایش یا تغییر زمان' })).toBeVisible();

    await r.council.goto('/council/calendar?view=agenda');
    await expect(r.council.getByRole('heading', { name: 'تقویم جلسات', level: 1 })).toBeVisible();
    await expect(r.council.locator(`a[href="/council/calendar/${interview}"]`).first()).toBeVisible();
    await r.council.goto('/council');
    await expect(r.council.getByRole('heading', { name: 'جلسات پیش رو' })).toBeVisible();
    await r.evaluator.goto('/mentor/sessions?view=agenda');
    await expect(r.evaluator.getByText('[آزمایشی] ارزیابی زبان تیم').first()).toBeVisible();
    await expect(r.evaluator.getByText('[آزمایشی] جلسه‌ی کوچینگ ماهانه')).toHaveCount(0);
    expect((await r.mentor.request.get(`/api/council/calendar?from=${day(0)}&to=${day(1)}`, { headers: ORIGIN })).status()).toBe(403);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  const r = await roles(browser);
  const { company, ids } = await accepted(browser, r, admin, '[آزمایشی] شرکت تازه، زعفران نمونه');
  const other = await accepted(browser, r, admin, '[آزمایشی] شرکت نمونه‌ی صنایع غذایی');
  const { coaching, interview } = await seedWorkspaces(admin, r.coach, ids.companyId, [other.ids.companyId]);
  const classes = (await (await company.request.get(`/api/workspace/company/calendar?from=${day(2)}&to=${day(2)}`, { headers: ORIGIN })).json()) as { events: { id: string; title: string }[] };
  const cls = classes.events.find((e) => e.title.includes('کلاس'))!.id;
  const applicant = (await submittedCompany(browser, '[آزمایشی] شرکت متقاضی تقویم', true))!;

  const shots: { name: string; page: Page; url: string; all?: boolean }[] = [
    { name: 'company-month', page: company, url: '/workspace/communication', all: true },
    { name: 'company-agenda', page: company, url: `/workspace/communication?view=agenda&date=${day(-3)}` },
    { name: 'company-class', page: company, url: `/workspace/communication/${cls}`, all: true },
    { name: 'company-new-event', page: company, url: '/workspace/communication/new' },
    { name: 'company-dashboard', page: company, url: '/workspace/dashboard' },
    { name: 'company-applicant', page: applicant, url: '/workspace/communication' },
    { name: 'mentor-agenda', page: r.mentor, url: `/mentor/sessions?view=agenda&date=${day(-3)}`, all: true },
    { name: 'mentor-event', page: r.mentor, url: `/mentor/sessions/${coaching.id}` },
    { name: 'mentor-dashboard', page: r.mentor, url: '/mentor' },
    { name: 'evaluator-week', page: r.evaluator, url: `/mentor/sessions?view=week&date=${day(2)}` },
    { name: 'council-month', page: r.council, url: '/council/calendar', all: true },
    { name: 'council-event', page: r.council, url: `/council/calendar/${interview}` },
    { name: 'council-dashboard', page: r.council, url: '/council' },
    { name: 'coach-dashboard', page: r.coach, url: '/coach' },
  ];
  const all = [company, applicant, r.mentor, r.evaluator, r.council, r.coach];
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
  for (const p of all) await p.request.patch('/api/me/preferences', { data: { theme: 'light', calendar: 'jalali' }, headers: ORIGIN });
});
