import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { accepted, post } from './calendar-helpers';
import { ORIGIN, submittedCompany } from './company-helpers';
import { roles, staff } from './admission-helpers';

/** Checkpoint 6.4c: the company's coaches and company–coach conversations → docs/reviews/6.4c/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/6.4c');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

async function profile(coach: Page) {
  const res = await coach.request.put('/api/coach/conversations/profile', {
    data: { headline: '[آزمایشی] کوچ توسعه‌ی صادرات و بازار', expertise: ['برنامه‌ریزی صادرات', 'بازارهای منطقه'], bio: '[آزمایشی] متن نمونه‌ی معرفی کوچ؛ محتوای واقعی را خود کوچ وارد می‌کند.', languages: ['فارسی', 'انگلیسی'], experienceYears: 9 },
    headers: ORIGIN,
  });
  expect(res.status(), await res.text()).toBe(200);
}

test.describe('coach conversations', () => {
  test('a company asks its coaches, a coach answers and resolves, the company reopens', async ({ browser }) => {
    test.setTimeout(300_000);
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    const r = await roles(browser);
    await profile(r.coach);
    const { company } = await accepted(browser, r, admin, '[آزمایشی] شرکت گفت‌وگو');

    await company.goto('/workspace/communication/coach');
    await expect(company.getByText('[آزمایشی] کوچ توسعه‌ی صادرات و بازار').first()).toBeVisible();
    await company.locator('#cv-subject').fill('[آزمایشی] مدارک گواهی مبدأ');
    await company.locator('#cv-body').fill('[آزمایشی] برای گواهی مبدأ محموله‌ی زعفران چه مدارکی لازم است؟');
    await company.getByRole('button', { name: 'ارسال' }).click();
    await expect(company.getByRole('heading', { name: '[آزمایشی] مدارک گواهی مبدأ', level: 1 })).toBeVisible();
    const id = company.url().split('/').pop()!;

    await r.coach.goto('/coach/meetings/messages');
    await r.coach.getByRole('link', { name: /\[آزمایشی\] مدارک گواهی مبدأ/ }).first().click();
    await r.coach.locator('#cv-reply').fill('[آزمایشی] فاکتور، پروانه‌ی بهره‌برداری و کارت بازرگانی.');
    await r.coach.getByRole('button', { name: 'ارسال' }).click();
    await expect(r.coach.getByText('[آزمایشی] فاکتور، پروانه‌ی بهره‌برداری و کارت بازرگانی.')).toBeVisible();
    await r.coach.getByRole('button', { name: 'حل شد' }).click();
    await expect(r.coach.getByRole('button', { name: 'باز کردن دوباره' })).toBeVisible();

    await company.goto(`/workspace/communication/coach/${id}`);
    await expect(company.getByText('حل شد').first()).toBeVisible();
    await company.locator('#cv-reply').fill('[آزمایشی] کارت بازرگانی هنوز صادر نشده؛ چه کنیم؟');
    await company.getByRole('button', { name: 'ارسال' }).click();
    await expect(company.getByText('منتظر پاسخ کوچ').first()).toBeVisible();
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  const r = await roles(browser);
  await profile(r.coach);
  const { company, ids } = await accepted(browser, r, admin, '[آزمایشی] شرکت تازه، زعفران نمونه');
  const applicant = (await submittedCompany(browser, '[آزمایشی] شرکت متقاضی گفت‌وگو', true))!;
  const msg = (p: Page, url: string, body: string) => post(p, url, { body }, 200);
  const a = await post(company, '/api/workspace/company/coach/conversations', { subject: '[آزمایشی] مدارک گواهی مبدأ', body: '[آزمایشی] برای گواهی مبدأ محموله‌ی زعفران به امارات چه مدارکی لازم است و از کجا بگیریم؟' });
  await msg(r.coach, `/api/coach/conversations/${a.id}/messages`, '[آزمایشی] فاکتور تجاری، پروانه‌ی بهره‌برداری و کارت بازرگانی. درخواست را از سامانه‌ی اتاق بازرگانی ثبت کنید.');
  await msg(company, `/api/workspace/company/coach/conversations/${a.id}/messages`, '[آزمایشی] کارت بازرگانی ما هنوز صادر نشده است؛ می‌توانیم با کارت شرکت دیگری صادر کنیم؟');
  const b = await post(company, '/api/workspace/company/coach/conversations', { subject: '[آزمایشی] زمان جلسه‌ی کوچینگ ماه بعد', body: '[آزمایشی] اگر ممکن است جلسه را یک هفته عقب بیندازیم.' });
  await msg(r.coach, `/api/coach/conversations/${b.id}/messages`, '[آزمایشی] حتماً؛ زمان تازه را در تقویم گذاشتم.');
  await post(r.coach, `/api/coach/conversations/${b.id}/status`, { resolved: true }, 200);
  await post(r.coach, '/api/coach/conversations', { companyId: ids.companyId, subject: '[آزمایشی] گزارش ماهانه', body: '[آزمایشی] لطفاً گزارش این ماه را تا پنج‌شنبه بفرستید.' });

  const shots: { name: string; page: Page; url: string; all?: boolean }[] = [
    { name: 'company-coach', page: company, url: '/workspace/communication/coach', all: true },
    { name: 'company-conversation', page: company, url: `/workspace/communication/coach/${a.id}`, all: true },
    { name: 'company-applicant', page: applicant, url: '/workspace/communication/coach' },
    { name: 'coach-messages', page: r.coach, url: '/coach/meetings/messages?filter=all', all: true },
    { name: 'coach-conversation', page: r.coach, url: `/coach/meetings/messages/${a.id}` },
    { name: 'coach-resolved', page: r.coach, url: `/coach/meetings/messages/${b.id}` },
    { name: 'coach-new', page: r.coach, url: '/coach/meetings/messages/new' },
    { name: 'coach-profile', page: r.coach, url: '/coach/meetings/profile' },
  ];
  const all = [company, applicant, r.coach];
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
