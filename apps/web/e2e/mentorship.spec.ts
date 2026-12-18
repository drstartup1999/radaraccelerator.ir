import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { accepted, at, day, post } from './calendar-helpers';
import { ORIGIN, submittedCompany } from './company-helpers';
import { roles, staff } from './admission-helpers';

/** Checkpoint 6.4a: mentorship requests, mentor profile, coach recommendations, sessions and reports → docs/reviews/6.4a/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/6.4a');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

const PROFILE = {
  headline: '[آزمایشی] مشاور ورود به بازارهای حاشیه‌ی خلیج فارس',
  bio: '[آزمایشی] همراهی شرکت‌های کوچک و متوسط در قیمت‌گذاری صادراتی، انتخاب نماینده و حضور در نمایشگاه‌های منطقه.',
  expertise: ['[آزمایشی] بازار امارات', 'قیمت‌گذاری صادراتی', 'نمایشگاه‌های تجاری'],
  background: '[آزمایشی] سابقه‌ی نمونه برای نمایش؛ محتوای واقعی را منتور وارد می‌کند.',
  experienceYears: 12,
  languages: ['فارسی', 'انگلیسی', 'عربی'],
  available: true,
};

async function profile(mentor: Page) {
  const res = await mentor.request.put('/api/mentor/mentorship/profile', { data: PROFILE, headers: ORIGIN });
  expect(res.status(), await res.text()).toBe(200);
}

const get = async <T,>(p: Page, url: string) => (await (await p.request.get(url, { headers: ORIGIN })).json()) as T;

test.describe('mentorship', () => {
  test('a company asks a mentor, the mentor approves and schedules; a coach recommends a mentor for a request without one', async ({ browser }) => {
    test.setTimeout(300_000);
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    const r = await roles(browser);
    await profile(r.mentor);
    const { company, ids } = await accepted(browser, r, admin, '[آزمایشی] شرکت منتورینگ');

    // Company: the directory, then a request to this mentor.
    await company.goto('/workspace/communication/mentors');
    await expect(company.getByRole('heading', { name: 'ارتباطات و منتورینگ', level: 1 })).toBeVisible();
    await expect(company.getByText(PROFILE.headline).first()).toBeVisible();
    await company.getByRole('link', { name: 'درخواست از این منتور' }).first().click();
    await company.waitForURL(/\?mentor=/);
    await expect(company.locator('#req-mentor')).not.toHaveValue('');
    await company.getByLabel('موضوع').fill('[آزمایشی] ورود به بازار امارات');
    await company.getByLabel('شرح نیاز').fill('[آزمایشی] می‌خواهیم نماینده‌ی فروش در دبی انتخاب کنیم و قیمت‌گذاری را بازبینی کنیم.');
    await company.getByRole('button', { name: 'ارسال درخواست' }).click();
    await expect(company.getByRole('heading', { name: '[آزمایشی] ورود به بازار امارات', level: 1 })).toBeVisible();
    await expect(company.getByText('در انتظار بررسی').first()).toBeVisible();
    const requestId = company.url().split('/').pop()!;

    // Mentor: sees the company's context, approves and schedules a session.
    await r.mentor.goto(`/mentor/sessions/requests/${requestId}`);
    await expect(r.mentor.getByRole('heading', { name: 'درباره‌ی شرکت' })).toBeVisible();
    await r.mentor.getByRole('button', { name: 'تأیید منتورینگ' }).click();
    await expect(r.mentor.getByText('منتورینگ تأیید شد')).toBeVisible();
    await r.mentor.getByRole('button', { name: 'زمان‌بندی جلسه' }).click();
    await r.mentor.getByLabel('نشانی جلسه‌ی آنلاین').fill('https://meet.example.com/radar-mentoring');
    await r.mentor.getByRole('button', { name: 'ثبت جلسه در تقویم' }).click();
    // Earlier runs may hold this slot: the conflict warning lets the mentor schedule anyway.
    const ack = r.mentor.getByRole('button', { name: 'ثبت با وجود هم‌پوشانی' });
    await expect(ack.or(r.mentor.getByRole('button', { name: 'زمان‌بندی جلسه' }))).toBeVisible();
    if (await ack.isVisible()) await ack.click();
    await expect(r.mentor.getByRole('button', { name: 'زمان‌بندی جلسه' })).toBeVisible();
    await r.mentor.goto('/mentor/companies');
    await expect(r.mentor.getByText('[آزمایشی] ورود به بازار امارات').first()).toBeVisible();

    // Company sees the approval but never the mentor's notes; it cannot decide.
    await company.goto(`/workspace/communication/mentorship/${requestId}`);
    await expect(company.getByText('منتورینگ تأیید شد')).toBeVisible();
    await expect(company.getByRole('button', { name: 'تأیید منتورینگ' })).toHaveCount(0);

    // A request without a mentor: the coach recommends one.
    const open = await post(company, '/api/workspace/company/mentorship/requests', { mentorId: null, topic: '[آزمایشی] بسته‌بندی صادراتی', need: '[آزمایشی] منتوری برای استاندارد بسته‌بندی بازار اروپا می‌خواهیم.' });
    await r.coach.goto(`/coach/meetings/mentorship/${open.id}`);
    await expect(r.coach.getByRole('heading', { name: 'پیشنهاد منتور' })).toBeVisible();
    await r.coach.locator('#rec-mentor').selectOption({ index: 1 });
    await r.coach.getByRole('button', { name: 'ثبت پیشنهاد' }).click();
    await expect(r.coach.getByRole('heading', { name: 'پیشنهاد منتور' })).toHaveCount(0);

    // Evaluators have no mentoring module.
    expect((await r.evaluator.request.get('/api/mentor/mentorship/requests', { headers: ORIGIN })).status()).toBe(403);
    expect(ids.companyId).toBeTruthy();
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  const r = await roles(browser);
  await profile(r.mentor);
  const { company } = await accepted(browser, r, admin, '[آزمایشی] شرکت تازه، زعفران نمونه');
  const applicant = (await submittedCompany(browser, '[آزمایشی] شرکت متقاضی منتورینگ', true))!;
  const mentorId = (await get<{ id: string }[]>(r.coach, '/api/coach/mentorship/mentors'))[0].id;

  // An approved mentorship with a past session and its report, and a future session.
  const main = await post(company, '/api/workspace/company/mentorship/requests', { mentorId, topic: '[آزمایشی] ورود به بازار امارات', need: '[آزمایشی] می‌خواهیم نماینده‌ی فروش در دبی انتخاب کنیم و قیمت‌گذاری صادراتی را بازبینی کنیم.' });
  await post(r.mentor, `/api/mentor/mentorship/requests/${main.id}/decision`, { decision: 'approve', reason: '', version: main.version }, 200);
  await post(r.mentor, `/api/mentor/mentorship/requests/${main.id}/sessions`, { title: '[آزمایشی] جلسه‌ی اول منتورینگ', startsAt: at(day(-3), '10:00'), endsAt: at(day(-3), '11:00'), timezone: 'Asia/Tehran', location: '[آزمایشی] اتاق بازرگانی اصفهان', meetingUrl: '', withCoach: true, acknowledgeConflicts: true });
  await post(r.mentor, `/api/mentor/mentorship/requests/${main.id}/sessions`, { title: '[آزمایشی] جلسه‌ی دوم منتورینگ', startsAt: at(day(4), '16:00'), endsAt: at(day(4), '17:00'), timezone: 'Asia/Tehran', location: '', meetingUrl: 'https://meet.example.com/radar-mentoring', withCoach: false, acknowledgeConflicts: true });
  const detail = await get<{ sessionsList: { event: { id: string; startsAt: string } }[] }>(r.mentor, `/api/mentor/mentorship/requests/${main.id}`);
  const first = detail.sessionsList.map((s) => s.event).sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0].id;
  const rep = await r.mentor.request.put(`/api/mentor/mentorship/requests/${main.id}/sessions/${first}/report`, {
    data: {
      issues: '[آزمایشی] قیمت تمام‌شده‌ی محموله برای بازار امارات روشن نیست.',
      recommendations: '[آزمایشی] جدول قیمت را بر پایه‌ی اینکوترمز CIF دوباره بسازید.',
      opportunities: '[آزمایشی] نمایشگاه غذای دبی در فصل آینده.',
      risks: '[آزمایشی] وابستگی به یک خریدار.',
      nextSteps: '[آزمایشی] فهرست سه نماینده‌ی احتمالی تا جلسه‌ی بعد.',
      followUp: '[آزمایشی] ارسال جدول قیمت برای منتور.',
      followUpDone: false,
      version: null,
    },
    headers: ORIGIN,
  });
  expect(rep.status(), await rep.text()).toBe(200);
  // A request waiting for a coach's recommendation, and one rejected with a reason.
  await post(company, '/api/workspace/company/mentorship/requests', { mentorId: null, topic: '[آزمایشی] بسته‌بندی صادراتی', need: '[آزمایشی] منتوری برای استاندارد بسته‌بندی بازار اروپا می‌خواهیم.' });
  const rej = await post(company, '/api/workspace/company/mentorship/requests', { mentorId, topic: '[آزمایشی] ثبت برند در ترکیه', need: '[آزمایشی] برای ثبت علامت تجاری راهنمایی می‌خواهیم.' });
  await post(r.mentor, `/api/mentor/mentorship/requests/${rej.id}/decision`, { decision: 'reject', reason: '[آزمایشی] این موضوع در حوزه‌ی تخصص من نیست؛ کوچ منتور حقوقی را معرفی می‌کند.', version: rej.version }, 200);
  const pending = await post(company, '/api/workspace/company/mentorship/requests', { mentorId, topic: '[آزمایشی] قرارداد با نماینده‌ی فروش', need: '[آزمایشی] پیش‌نویس قرارداد نمایندگی را با هم مرور کنیم.' });

  const shots: { name: string; page: Page; url: string; all?: boolean }[] = [
    { name: 'company-mentors', page: company, url: '/workspace/communication/mentors', all: true },
    { name: 'company-requests', page: company, url: '/workspace/communication/mentorship' },
    { name: 'company-request', page: company, url: `/workspace/communication/mentorship/${main.id}`, all: true },
    { name: 'company-rejected', page: company, url: `/workspace/communication/mentorship/${rej.id}` },
    { name: 'company-applicant', page: applicant, url: '/workspace/communication/mentorship' },
    { name: 'mentor-requests', page: r.mentor, url: '/mentor/sessions/requests', all: true },
    { name: 'mentor-pending', page: r.mentor, url: `/mentor/sessions/requests/${pending.id}` },
    { name: 'mentor-request', page: r.mentor, url: `/mentor/sessions/requests/${main.id}`, all: true },
    { name: 'mentor-companies', page: r.mentor, url: '/mentor/companies' },
    { name: 'mentor-profile', page: r.mentor, url: '/mentor/profile' },
    { name: 'mentor-dashboard', page: r.mentor, url: '/mentor' },
    { name: 'coach-requests', page: r.coach, url: '/coach/meetings/mentorship', all: true },
    { name: 'coach-mentors', page: r.coach, url: '/coach/meetings/mentors' },
    { name: 'coach-new', page: r.coach, url: '/coach/meetings/mentorship/new' },
  ];
  const all = [company, applicant, r.mentor, r.coach];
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
