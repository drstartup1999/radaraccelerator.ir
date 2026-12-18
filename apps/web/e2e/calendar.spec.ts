import path from 'node:path';
import { tehranYmd, zonedInstant } from '@radar/contracts';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN, submittedCompany } from './company-helpers';
import { acceptedByAdmin, find, PROGRAM, roles, staff } from './admission-helpers';

/** Checkpoint 6.3: the unified calendar for admins and coaches → docs/reviews/6.3/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/6.3');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

type Options = { types?: never; programs: { id: string }[]; people: { id: string; role: string; companyId: string | null; programIds: string[] }[] };
type Type = { id: string; key: string | null };
type Detail = { id: string; version: number };

const day = (offset: number) => tehranYmd(new Date(Date.now() + offset * 86_400_000));
const at = (d: string, hm: string) => zonedInstant(d, hm, 'Asia/Tehran').toISOString();

async function post(p: Page, url: string, data: object, status = 201): Promise<Detail> {
  const res = await p.request.post(url, { data, headers: ORIGIN });
  expect(res.status(), await res.text()).toBe(status);
  return (await res.json()) as Detail;
}

/** Test events around this week, all marked [آزمایشی]. */
async function seedCalendar(admin: Page, coach: Page, companyId: string, others: string[]) {
  // Earlier runs' test events are cancelled so they neither clash nor crowd this run.
  const old = (await (await admin.request.get(`/api/admin/calendar?from=${day(-20)}&to=${day(40)}&status=scheduled&tasks=0`, { headers: ORIGIN })).json()) as { events: { id: string; title: string }[] };
  for (const e of old.events.filter((x) => x.title.startsWith('[آزمایشی]'))) {
    const d = (await (await admin.request.get(`/api/admin/calendar/events/${e.id}`, { headers: ORIGIN })).json()) as Detail;
    await post(admin, `/api/admin/calendar/events/${e.id}/cancel`, { reason: '[آزمایشی] پاک‌سازی اجرای قبلی', version: d.version }, 200);
  }
  const types = (await (await admin.request.get('/api/admin/calendar/types', { headers: ORIGIN })).json()) as Type[];
  const type = (key: string) => types.find((t) => t.key === key)!.id;
  const opts = (await (await coach.request.get('/api/coach/calendar/options', { headers: ORIGIN })).json()) as Options;
  const mentor = opts.people.find((p) => p.role.includes('منتور') && p.programIds.includes(PROGRAM))!.id;
  const coachId = opts.people.find((p) => p.role.includes('کوچ') && p.programIds.includes(PROGRAM))!.id;
  const member = opts.people.find((p) => p.companyId === companyId)!.id;
  const base = { programId: PROGRAM, companyId, responsibleId: coachId, location: '[آزمایشی] اتاق بازرگانی اصفهان، سالن ۲' };

  const coaching = await post(coach, '/api/coach/calendar/events', { ...base, title: '[آزمایشی] جلسه‌ی کوچینگ ماهانه', typeId: type('coaching'), startsAt: at(day(1), '10:00'), endsAt: at(day(1), '11:00'), participantIds: [mentor, member], description: '[آزمایشی] مرور نقشه‌ی راه و وظایف ماه آینده.' });
  await post(coach, '/api/coach/calendar/events', { ...base, title: '[آزمایشی] جلسه‌ی منتورینگ بازار امارات', typeId: type('mentoring'), startsAt: at(day(1), '10:30'), endsAt: at(day(1), '12:00'), participantIds: [mentor], meetingUrl: 'https://meet.example.com/radar-test', acknowledgeConflicts: true });
  await post(admin, '/api/admin/calendar/events', { programId: PROGRAM, companyId: null, companyIds: [companyId, ...others], title: '[آزمایشی] کلاس قیمت‌گذاری صادراتی', typeId: type('class'), startsAt: at(day(2), '14:00'), endsAt: at(day(2), '16:00'), responsibleId: coachId, location: '[آزمایشی] سالن آموزش' });
  await post(admin, '/api/admin/calendar/events', { programId: PROGRAM, companyId, title: '[آزمایشی] مصاحبه‌ی شورای راهبردی', typeId: type('council_interview'), startsAt: at(day(3), '09:00'), endsAt: at(day(3), '10:30'), participantIds: [coachId] });
  const platform = await post(admin, '/api/admin/calendar/events', { title: '[آزمایشی] نشست عمومی شرکت‌های پلتفرم', typeId: type('other'), startsAt: at(day(5), '16:00'), endsAt: at(day(5), '17:00'), meetingUrl: 'https://meet.example.com/radar-all' });
  await post(admin, '/api/admin/calendar/events', { programId: PROGRAM, companyIds: others, title: '[آزمایشی] کارگاه دوروزه‌ی بازاریابی دیجیتال', typeId: type('class'), startsAt: at(day(8), '09:00'), endsAt: at(day(9), '13:00') });
  const follow = await post(coach, '/api/coach/calendar/events', { ...base, title: '[آزمایشی] جلسه‌ی پیگیری اسناد', typeId: type('coaching'), startsAt: at(day(-2), '15:00'), endsAt: at(day(-2), '16:00'), participantIds: [member] });
  await post(coach, `/api/coach/calendar/events/${follow.id}/cancel`, { reason: '[آزمایشی] شرکت مدارک را زودتر فرستاد.', version: 1 }, 200);
  const moved = await post(coach, '/api/coach/calendar/events', { ...base, title: '[آزمایشی] ارزیابی تخصصی محصول', typeId: type('specialized_evaluation'), startsAt: at(day(4), '11:00'), endsAt: at(day(4), '12:00'), participantIds: [mentor] });
  const res = await coach.request.put(`/api/coach/calendar/events/${moved.id}`, { data: { ...base, title: '[آزمایشی] ارزیابی تخصصی محصول', typeId: type('specialized_evaluation'), startsAt: at(day(4), '13:00'), endsAt: at(day(4), '14:30'), participantIds: [mentor], reason: '[آزمایشی] درخواست منتور', version: 1 }, headers: ORIGIN });
  expect(res.status(), await res.text()).toBe(200);
  expect((await coach.request.post(`/api/coach/monitoring/${companyId}/tasks`, { data: { title: '[آزمایشی] تحلیل بازار هدف', description: '[آزمایشی] گزارش کوتاه.', dueOn: day(3) }, headers: ORIGIN })).status()).toBe(201);
  return { coaching, platform: platform.id };
}

async function accepted(browser: Parameters<typeof submittedCompany>[0], r: Awaited<ReturnType<typeof roles>>, admin: Page, name: string) {
  const company = (await submittedCompany(browser, name, true))!;
  const ids = await find(r.coach, name);
  await acceptedByAdmin(r, admin, ids);
  return { company, ids };
}

test.describe('calendar', () => {
  test('an admin plans an event in the form and is warned about an overlap', async ({ browser }) => {
    test.setTimeout(300_000);
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    const r = await roles(browser);
    const { ids } = await accepted(browser, r, admin, '[آزمایشی] شرکت تقویم');
    await seedCalendar(admin, r.coach, ids.companyId, []);

    // Gregorian dates in the form, by the user's calendar preference.
    await admin.request.patch('/api/me/preferences', { data: { calendar: 'gregorian' }, headers: ORIGIN });
    await admin.goto('/admin/programs/calendar');
    await expect(admin.getByRole('heading', { name: 'برنامه‌ها و فعالیت‌ها' })).toBeVisible();
    await admin.getByRole('link', { name: 'رویداد تازه' }).click();
    await admin.getByLabel('عنوان رویداد').fill('[آزمایشی] جلسه‌ی هماهنگی کوچ و منتور');
    await admin.getByLabel('نوع رویداد').selectOption({ label: 'جلسه‌ی کوچینگ' });
    const g = tehranYmd(new Date(Date.now() + 86_400_000));
    await admin.locator('#ev-day').fill(g);
    await admin.getByLabel('ساعت شروع', { exact: true }).selectOption('10');
    await admin.getByLabel('دقیقه شروع').selectOption('15');
    await admin.getByLabel('ساعت پایان', { exact: true }).selectOption('10');
    await admin.getByLabel('دقیقه پایان').selectOption('45');
    await admin.locator('#ev-program').selectOption(PROGRAM);
    await admin.getByRole('checkbox', { name: /منتور آزمایشی/ }).check();
    await admin.getByRole('button', { name: 'ساختن رویداد' }).click();
    await expect(admin.getByText('این زمان با رویدادهای دیگر هم‌پوشانی دارد')).toBeVisible();
    await admin.getByRole('button', { name: 'ذخیره با وجود هم‌پوشانی' }).click();
    await expect(admin.getByRole('heading', { name: '[آزمایشی] جلسه‌ی هماهنگی کوچ و منتور', level: 1 })).toBeVisible();
    await expect(admin.getByText(/با .* رویداد دیگر هم‌پوشانی دارد/)).toBeVisible();
    await admin.request.patch('/api/me/preferences', { data: { calendar: 'jalali' }, headers: ORIGIN });
  });

  test('a coach sees other coaches’ events but changes only their own; cancel keeps the reason', async ({ browser }) => {
    test.setTimeout(300_000);
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    const r = await roles(browser);
    const { ids } = await accepted(browser, r, admin, '[آزمایشی] شرکت تقویم دوم');
    const { coaching, platform } = await seedCalendar(admin, r.coach, ids.companyId, []);
    await r.coach.goto(`/coach/meetings?view=agenda&date=${day(0)}&status=scheduled`);
    await r.coach.locator(`a[href="/coach/meetings/${platform}"]`).click();
    await expect(r.coach.getByRole('heading', { name: '[آزمایشی] نشست عمومی شرکت‌های پلتفرم', level: 1 })).toBeVisible();
    await expect(r.coach.getByText('فقط برگزارکننده، مسئول رویداد یا مدیر می‌تواند آن را تغییر دهد.')).toBeVisible();
    await r.coach.goto(`/coach/meetings/${coaching.id}`);
    await r.coach.getByRole('button', { name: 'لغو رویداد' }).click();
    await r.coach.getByLabel('دلیل لغو').fill('[آزمایشی] جلسه با کلاس هم‌زمان شد.');
    await r.coach.getByRole('dialog').getByRole('button', { name: 'لغو رویداد' }).click();
    await expect(r.coach.getByRole('alert').filter({ hasText: 'این رویداد لغو شده است' })).toContainText('[آزمایشی] جلسه با کلاس هم‌زمان شد.');
    expect((await r.mentor.request.get(`/api/coach/calendar?from=${day(0)}&to=${day(1)}`, { headers: ORIGIN })).status()).toBe(403);
    const company = await staff(browser, ACCOUNTS.companyL1);
    expect((await company.request.get(`/api/admin/calendar?from=${day(0)}&to=${day(1)}`, { headers: ORIGIN })).status()).toBe(403);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  const r = await roles(browser);
  const { ids } = await accepted(browser, r, admin, '[آزمایشی] شرکت تازه، زعفران نمونه');
  const other = await accepted(browser, r, admin, '[آزمایشی] شرکت نمونه‌ی صنایع غذایی');
  const { coaching, platform } = await seedCalendar(admin, r.coach, ids.companyId, [other.ids.companyId]);
  const today = day(0);

  const shots: { name: string; page: Page; url: string; all?: boolean }[] = [
    { name: 'admin-month', page: admin, url: '/admin/programs/calendar', all: true },
    { name: 'admin-week', page: admin, url: `/admin/programs/calendar?view=week&date=${day(1)}`, all: true },
    { name: 'admin-day', page: admin, url: `/admin/programs/calendar?view=day&date=${day(1)}` },
    { name: 'admin-agenda', page: admin, url: `/admin/programs/calendar?view=agenda&date=${day(-3)}` },
    { name: 'admin-conflicts-filter', page: admin, url: `/admin/programs/calendar?view=agenda&date=${today}&conflicts=1` },
    { name: 'admin-event-conflict', page: admin, url: `/admin/programs/calendar/${coaching.id}`, all: true },
    { name: 'admin-new-event', page: admin, url: '/admin/programs/calendar/new', all: true },
    { name: 'admin-event-types', page: admin, url: '/admin/programs/calendar/types' },
    { name: 'coach-month', page: r.coach, url: '/coach/meetings', all: true },
    { name: 'coach-week', page: r.coach, url: `/coach/meetings?view=week&date=${day(1)}` },
    { name: 'coach-platform-event', page: r.coach, url: `/coach/meetings/${platform}` },
  ];
  const all = [admin, r.coach];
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
  // The same month in Gregorian.
  await admin.request.patch('/api/me/preferences', { data: { theme: 'light', calendar: 'gregorian' }, headers: ORIGIN });
  await admin.context().addCookies([{ name: 'radar_theme', value: 'light', url: 'http://localhost:3000' }]);
  await admin.setViewportSize({ width: 1440, height: 900 });
  await admin.goto('/admin/programs/calendar');
  await admin.waitForLoadState('networkidle');
  await admin.screenshot({ path: `${OUT}/admin-month-gregorian--desktop-light.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
  for (const p of all) await p.request.patch('/api/me/preferences', { data: { theme: 'light', calendar: 'jalali' }, headers: ORIGIN });
});
