import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { accepted, at, day, post, type Options, type Type } from './calendar-helpers';
import { ORIGIN } from './company-helpers';
import { PROGRAM, roles, staff } from './admission-helpers';

/** Checkpoint 6.4d: meeting records and agreed actions → docs/reviews/6.4d/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/6.4d');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

async function meeting(admin: Page, coach: Page, companyId: string, title: string, offset: number) {
  const types = (await (await admin.request.get('/api/admin/calendar/types', { headers: ORIGIN })).json()) as Type[];
  const opts = (await (await coach.request.get('/api/coach/calendar/options', { headers: ORIGIN })).json()) as Options;
  const coachId = opts.people.find((p) => p.role.includes('کوچ') && p.programIds.includes(PROGRAM))!.id;
  const member = opts.people.find((p) => p.companyId === companyId)!.id;
  const e = await post(coach, '/api/coach/calendar/events', {
    title, typeId: types.find((t) => t.key === 'coaching')!.id, startsAt: at(day(offset), '10:00'), endsAt: at(day(offset), '11:00'),
    programId: PROGRAM, companyId, responsibleId: coachId, participantIds: [member], location: '[آزمایشی] اتاق بازرگانی اصفهان، سالن ۲',
    description: '[آزمایشی] مرور بازار هدف و برنامه‌ی نمایشگاه.', acknowledgeConflicts: true,
  });
  return { id: e.id, coachId, member };
}

test.describe('meeting records', () => {
  test('coach writes and shares minutes; the company sees them and closes its action', async ({ browser }) => {
    test.setTimeout(300_000);
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    const r = await roles(browser);
    const { company, ids } = await accepted(browser, r, admin, '[آزمایشی] شرکت صورت‌جلسه');
    const m = await meeting(admin, r.coach, ids.companyId, '[آزمایشی] جلسه‌ی کوچینگ ماهانه', -2);

    await r.coach.goto('/coach/meetings/records');
    await expect(r.coach.getByRole('link', { name: '[آزمایشی] جلسه‌ی کوچینگ ماهانه' }).first()).toBeVisible();
    await r.coach.goto(`/coach/meetings/${m.id}`);
    await r.coach.getByRole('link', { name: 'نوشتن صورت‌جلسه' }).click();
    await expect(r.coach.getByRole('heading', { name: 'صورت‌جلسه', level: 1 })).toBeVisible();
    await r.coach.locator('#mr-summary').fill('[آزمایشی] بازار امارات بررسی شد و برنامه‌ی نمایشگاه دبی مرور شد.');
    await r.coach.locator('#mr-notes').fill('[آزمایشی] یادداشت داخلی که شرکت نباید ببیند.');
    await r.coach.getByRole('button', { name: 'افزودن اقدام' }).click();
    await r.coach.locator('#mr-a0-title').fill('[آزمایشی] ارسال کاتالوگ انگلیسی');
    await r.coach.getByRole('checkbox', { name: /با شرکت به اشتراک/ }).check();
    await r.coach.getByRole('button', { name: 'ذخیره و اشتراک' }).click();
    await expect(r.coach).toHaveURL(new RegExp(`/coach/meetings/${m.id}$`));
    await expect(r.coach.getByText('با شرکت به اشتراک گذاشته شد')).toBeVisible();

    await company.goto(`/workspace/communication/${m.id}`);
    await expect(company.getByText('[آزمایشی] بازار امارات بررسی شد', { exact: false })).toBeVisible();
    await expect(company.getByText('یادداشت داخلی که شرکت نباید ببیند', { exact: false })).toHaveCount(0);
    await company.getByRole('button', { name: 'علامت انجام‌شده برای «[آزمایشی] ارسال کاتالوگ انگلیسی»' }).click();
    await expect(company.getByRole('button', { name: /برگرداندن «\[آزمایشی\] ارسال کاتالوگ انگلیسی» به باز/ })).toBeVisible();
    await company.goto('/workspace/communication/records');
    await expect(company.getByText('اقدام بازی نیست')).toBeVisible();
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  const r = await roles(browser);
  const { company, ids } = await accepted(browser, r, admin, '[آزمایشی] شرکت تازه، زعفران نمونه');
  const a = await meeting(admin, r.coach, ids.companyId, '[آزمایشی] جلسه‌ی کوچینگ ماهانه', -3);
  const b = await meeting(admin, r.coach, ids.companyId, '[آزمایشی] جلسه‌ی بررسی نمایشگاه', -1);
  const c = await meeting(admin, r.coach, ids.companyId, '[آزمایشی] جلسه‌ی پیگیری قرارداد', -6);
  const put = async (id: string, data: object) => {
    const res = await r.coach.request.put(`/api/coach/calendar/events/${id}/record`, { data, headers: ORIGIN });
    expect(res.status(), await res.text()).toBe(200);
  };
  await put(a.id, {
    summary: '[آزمایشی] بازار امارات و عمان بررسی شد. شرکت گزارش فروش سه ماه گذشته را ارائه کرد و درباره‌ی شرکت در نمایشگاه غذای دبی گفت‌وگو شد.\n[آزمایشی] کاتالوگ فعلی برای خریداران عرب‌زبان مناسب نیست.',
    decisions: '[آزمایشی] شرکت در نمایشگاه دبی با غرفه‌ی مشترک.\n[آزمایشی] اولویت بازار: امارات، سپس عمان.',
    internalNotes: '[آزمایشی] تیم مالی شرکت برای پیش‌پرداخت غرفه آمادگی ندارد؛ در جلسه‌ی بعد پیگیری شود.',
    share: true, version: null,
    actions: [
      { title: '[آزمایشی] آماده کردن کاتالوگ انگلیسی و عربی', owner: 'company', ownerUserId: a.member, dueOn: day(-1) },
      { title: '[آزمایشی] ارسال فهرست قیمت صادراتی', owner: 'company', dueOn: day(7) },
      { title: '[آزمایشی] معرفی کارگزار گمرکی', owner: 'team', ownerUserId: a.coachId, dueOn: day(5) },
    ],
  });
  await put(c.id, { summary: '[آزمایشی] پیش‌نویس قرارداد نمایندگی مرور شد و بندهای پرداخت اصلاح شد.', share: true, version: null, actions: [{ title: '[آزمایشی] ارسال قرارداد اصلاح‌شده', owner: 'company', dueOn: day(-2) }] });
  const st = (await (await company.request.get(`/api/workspace/company/calendar/events/${c.id}/record`, { headers: ORIGIN })).json()) as { record: { actions: { id: string }[] } };
  await post(company, `/api/workspace/company/calendar/events/${c.id}/record/actions/${st.record.actions[0]!.id}`, { done: true }, 200);

  const shots: { name: string; page: Page; url: string; all?: boolean }[] = [
    { name: 'coach-records', page: r.coach, url: '/coach/meetings/records', all: true },
    { name: 'coach-meeting', page: r.coach, url: `/coach/meetings/${a.id}`, all: true },
    { name: 'coach-editor', page: r.coach, url: `/coach/meetings/${a.id}/record` },
    { name: 'coach-new-record', page: r.coach, url: `/coach/meetings/${b.id}/record` },
    { name: 'company-records', page: company, url: '/workspace/communication/records', all: true },
    { name: 'company-meeting', page: company, url: `/workspace/communication/${a.id}`, all: true },
    { name: 'admin-meeting', page: admin, url: `/admin/programs/calendar/${a.id}` },
  ];
  const all = [company, r.coach, admin];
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
