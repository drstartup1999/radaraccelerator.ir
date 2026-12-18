import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { accepted, day, post } from './calendar-helpers';
import { ORIGIN, submittedCompany } from './company-helpers';
import { roles, staff } from './admission-helpers';

/** Checkpoint 6.5a: graduation and the company's «عملکرد و سوابق» → docs/reviews/6.5a/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/6.5a');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];
const SUMMARY = '[آزمایشی] شرکت همه‌ی فازهای برنامه را به پایان رساند، کاتالوگ صادراتی را آماده کرد و نخستین محموله را به امارات فرستاد.';

async function tasks(coach: Page, companyId: string) {
  const base = `/api/coach/monitoring/${companyId}/tasks`;
  const a = await post(coach, base, { title: '[آزمایشی] تهیه‌ی کاتالوگ صادراتی', description: '[آزمایشی] کاتالوگ انگلیسی محصولات با مشخصات فنی.', dueOn: day(10) });
  await post(coach, base, { title: '[آزمایشی] برآورد قیمت تمام‌شده‌ی صادراتی', description: '[آزمایشی] جدول هزینه تا مقصد برای سه محصول اصلی.', dueOn: day(14) });
  await post(coach, `${base}/${a.id}/complete`, { reason: '[آزمایشی] در جلسه‌ی کوچینگ تأیید شد.' }, 200);
}

async function graduate(admin: Page, companyId: string) {
  await admin.goto(`/admin/companies/${companyId}`);
  await admin.getByRole('button', { name: 'ثبت فارغ‌التحصیلی' }).click();
  await admin.locator('#grad-summary').fill(SUMMARY);
  await admin.locator('#grad-note').fill('[آزمایشی] برای منتورینگ پس از یک سال پیگیری شود.');
  await admin.getByRole('button', { name: 'تأیید فارغ‌التحصیلی' }).click();
  await expect(admin.getByText('جمع‌بندی پایانی (شرکت می‌بیند)')).toBeVisible();
}

test.describe('graduation', () => {
  test('admin confirms graduation; the company sees its final summary read-only, never the internal note', async ({ browser }) => {
    test.setTimeout(300_000);
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    const r = await roles(browser);
    const { company, ids } = await accepted(browser, r, admin, '[آزمایشی] شرکت فارغ‌التحصیلی');
    await company.goto('/workspace/performance');
    await expect(company.getByRole('heading', { name: 'عملکرد و سوابق', level: 1 })).toBeVisible();
    await expect(company.getByRole('heading', { name: 'نتیجه‌ی پذیرش', level: 3 })).toBeVisible();
    await graduate(admin, ids.companyId);
    await company.goto('/workspace/performance');
    await expect(company.getByRole('status').filter({ hasText: 'بایگانی، فقط مشاهده' })).toBeVisible();
    await expect(company.getByText(SUMMARY)).toBeVisible();
    await expect(company.getByText('برای منتورینگ پس از یک سال', { exact: false })).toHaveCount(0);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  const r = await roles(browser);
  const live = await accepted(browser, r, admin, '[آزمایشی] شرکت تازه، زعفران نمونه');
  const done = await accepted(browser, r, admin, '[آزمایشی] شرکت فارغ‌التحصیل، پسته‌ی نمونه');
  const applicant = (await submittedCompany(browser, '[آزمایشی] شرکت متقاضی عملکرد', true))!;
  await tasks(r.coach, live.ids.companyId);
  await tasks(r.coach, done.ids.companyId);
  await live.company.goto('/workspace/program');
  await done.company.goto('/workspace/program');
  await graduate(admin, done.ids.companyId);

  const shots: { name: string; page: Page; url: string; all?: boolean }[] = [
    { name: 'company-performance', page: live.company, url: '/workspace/performance', all: true },
    { name: 'graduated-performance', page: done.company, url: '/workspace/performance', all: true },
    { name: 'graduated-dashboard', page: done.company, url: '/workspace/dashboard' },
    { name: 'applicant-performance', page: applicant, url: '/workspace/performance' },
    { name: 'admin-company', page: admin, url: `/admin/companies/${live.ids.companyId}` },
    { name: 'admin-graduated', page: admin, url: `/admin/companies/${done.ids.companyId}`, all: true },
  ];
  const all = [live.company, done.company, applicant, admin];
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
  // The graduation dialog itself, once (light, desktop) on the live company.
  await admin.setViewportSize({ width: 1440, height: 900 });
  await admin.request.patch('/api/me/preferences', { data: { theme: 'light', calendar: 'jalali' }, headers: ORIGIN });
  await admin.context().addCookies([{ name: 'radar_theme', value: 'light', url: 'http://localhost:3000' }]);
  await admin.goto(`/admin/companies/${live.ids.companyId}`);
  await admin.getByRole('button', { name: 'ثبت فارغ‌التحصیلی' }).click();
  await admin.locator('#grad-summary').fill(SUMMARY);
  await admin.screenshot({ path: `${OUT}/admin-graduate-dialog--desktop-light.jpg`, type: 'jpeg', quality: 80 });
  for (const p of all) await p.request.patch('/api/me/preferences', { data: { theme: 'light', calendar: 'jalali' }, headers: ORIGIN });
});
