import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { accepted, day, post } from './calendar-helpers';
import { ORIGIN } from './company-helpers';
import { roles, staff } from './admission-helpers';

/** Checkpoint 7.3d2: the admin's read-only overview of company issues (P-66) → docs/reviews/7.3d2/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/7.3d2');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

test('the admin sees coaches\u2019 issues across companies, read-only', async ({ browser }) => {
  test.setTimeout(300_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  const r = await roles(browser);
  const a = await accepted(browser, r, admin, '[آزمایشی] شرکت صادراتی نمونه‌ی مشکلات');
  const base = `/api/coach/monitoring/${a.ids.companyId}/issues`;
  const view = await (await r.coach.request.get(base, { headers: ORIGIN })).json();
  const member = view.people.company[0]?.id ?? null;
  const title = `[آزمایشی] تأخیر در صدور مجوز ${Date.now().toString().slice(-5)}`;
  await post(r.coach, base, { kind: 'delay', severity: 'high', title, description: '[آزمایشی] ارسال نخستین محموله عقب افتاده است.', actions: [{ title: '[آزمایشی] پیگیری حضوری مجوز', owner: 'company', ownerUserId: member, dueOn: day(-2) }, { title: '[آزمایشی] معرفی کارگزار گمرکی', owner: 'team', dueOn: day(6) }] });
  await post(r.coach, base, { kind: 'risk', severity: 'medium', title: '[آزمایشی] نوسان نرخ ارز و قیمت‌گذاری', description: '', actions: [{ title: '[آزمایشی] بازنگری جدول قیمت', owner: 'company', dueOn: day(5) }] });
  const old = await post(r.coach, base, { kind: 'barrier', severity: 'low', title: '[آزمایشی] نبود کارت بازرگانی فعال', description: '', actions: [] });
  const cur = (await (await r.coach.request.get(base, { headers: ORIGIN })).json()).issues.find((i: { id: string }) => i.id === old.id);
  expect((await r.coach.request.post(`${base}/${old.id}/resolve`, { data: { resolution: '[آزمایشی] کارت بازرگانی تمدید شد.', expectedUpdatedAt: cur.updatedAt }, headers: ORIGIN })).status()).toBe(204);

  await admin.goto('/admin/companies');
  await admin.getByRole('link', { name: 'مشکلات و ریسک‌ها' }).click();
  await admin.waitForURL('**/admin/companies/issues');
  await expect(admin.getByRole('heading', { name: title })).toBeVisible();
  await admin.getByRole('link', { name: /اقدام‌های عقب‌افتاده/ }).click();
  await expect(admin.getByRole('heading', { name: title })).toBeVisible();
  await expect(admin.getByRole('heading', { name: '[آزمایشی] نوسان نرخ ارز و قیمت‌گذاری' })).toHaveCount(0);
  await expect(admin.getByRole('button', { name: /حل شد|ویرایش/ })).toHaveCount(0);
  const fin = await staff(browser, ACCOUNTS.financeAdmin);
  expect((await fin.request.get('/api/admin/issues', { headers: ORIGIN })).status()).toBe(403);

  const shoot = async (name: string, url: string, all: boolean) => {
    for (const theme of ['light', 'dark'] as const) {
      await admin.context().addCookies([{ name: 'radar_theme', value: theme, url: 'http://localhost:3000' }]);
      await admin.request.patch('/api/me/preferences', { data: { theme, calendar: 'jalali' }, headers: ORIGIN });
      for (const vp of VIEWPORTS) {
        if (!all && !(theme === 'light' ? vp.name !== 'tablet' : vp.name === 'mobile')) continue;
        await admin.setViewportSize({ width: vp.width, height: vp.height });
        await admin.goto(url);
        await admin.waitForLoadState('networkidle');
        await admin.evaluate(() => document.fonts.ready);
        await admin.waitForTimeout(300);
        const overflow = await admin.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${name} ${vp.name} has horizontal overflow`).toBeLessThanOrEqual(0);
        await admin.screenshot({ path: `${OUT}/${name}--${vp.name}-${theme}.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
      }
    }
    await admin.context().addCookies([{ name: 'radar_theme', value: 'light', url: 'http://localhost:3000' }]);
    await admin.request.patch('/api/me/preferences', { data: { theme: 'light', calendar: 'jalali' }, headers: ORIGIN });
  };
  await shoot('admin-issues', '/admin/companies/issues', true);
  await shoot('admin-issues-overdue', '/admin/companies/issues?overdue=1', false);
  await shoot('admin-issues-resolved', '/admin/companies/issues?status=resolved', false);
  await shoot('admin-issues-empty-search', '/admin/companies/issues?q=zzzz-none', false);
});
