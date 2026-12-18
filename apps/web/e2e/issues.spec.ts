import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { accepted, day, post } from './calendar-helpers';
import { ORIGIN } from './company-helpers';
import { roles, staff } from './admission-helpers';

/** Checkpoint 6.5c: performance indicators, issues and corrective actions in the coach's monitoring (P-55) → docs/reviews/6.5c/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/6.5c');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

/** Some program data so the indicators have something to show. */
async function activity(coach: Page, companyId: string) {
  let v = await (await coach.request.get(`/api/coach/monitoring/${companyId}`, { headers: ORIGIN })).json();
  const edit = async (change: object) => {
    v = await post(coach, `/api/coach/monitoring/${companyId}/roadmap`, { version: v.roadmap?.updatedAt ?? '', change }, 200);
  };
  if (!v.roadmap) await edit({ op: 'start' });
  if (!v.roadmap.phases.length) await edit({ op: 'phase.add', title: '[آزمایشی] ورود به بازار هدف', description: '', deliverables: [], startsOn: '', endsOn: '' });
  const phase = v.roadmap.phases[0].id;
  await edit({ op: 'objective.add', phaseId: phase, title: '[آزمایشی] انتخاب بازار هدف اول', outcome: '' });
  await edit({ op: 'objective.add', phaseId: phase, title: '[آزمایشی] قیمت‌گذاری صادراتی', outcome: '' });
  const o = v.roadmap.phases[0].objectives.find((x: { title: string }) => x.title === '[آزمایشی] انتخاب بازار هدف اول');
  await edit({ op: 'objective.achieved', objectiveId: o.id, achieved: true });
  await edit({ op: 'milestone.add', phaseId: phase, title: '[آزمایشی] گزارش بازار', dueOn: day(-3) });
  const base = `/api/coach/monitoring/${companyId}/tasks`;
  const t = await post(coach, base, { title: '[آزمایشی] کاتالوگ صادراتی', description: '[آزمایشی] کاتالوگ انگلیسی محصولات.', dueOn: day(7) });
  await post(coach, `${base}/${t.id}/complete`, { reason: '[آزمایشی] در جلسه تأیید شد.' }, 200);
  await post(coach, base, { title: '[آزمایشی] برآورد قیمت تمام‌شده', description: '[آزمایشی] جدول هزینه تا مقصد.', dueOn: day(10) });
}

async function addIssue(coach: Page, companyId: string) {
  await coach.goto(`/coach/monitoring/${companyId}/issues`);
  await coach.getByRole('button', { name: 'ثبت مشکل' }).click();
  const dialog = coach.getByRole('dialog');
  await dialog.locator('#is-kind').selectOption('delay');
  await dialog.locator('#is-severity').selectOption('high');
  await dialog.locator('#is-title').fill('[آزمایشی] تأخیر در صدور مجوز بهداشت');
  await dialog.locator('#is-desc').fill('[آزمایشی] درخواست مجوز سه هفته است بی‌پاسخ مانده و ارسال نخستین محموله را عقب انداخته است.');
  await dialog.locator('#is-a0-title').fill('[آزمایشی] پیگیری حضوری از اداره‌ی بهداشت');
  await dialog.getByRole('button', { name: 'ثبت', exact: true }).click();
  await expect(coach.getByRole('heading', { name: '[آزمایشی] تأخیر در صدور مجوز بهداشت' })).toBeVisible();
}

test.describe('issues', () => {
  test('the coach records an issue with a corrective action, follows it up and resolves it; the company never sees it', async ({ browser }) => {
    test.setTimeout(300_000);
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    const r = await roles(browser);
    const { company, ids } = await accepted(browser, r, admin, '[آزمایشی] شرکت مشکلات');
    await addIssue(r.coach, ids.companyId);
    await expect(r.coach.getByText('مشکلات باز').first()).toBeVisible();
    await r.coach.getByRole('button', { name: 'انجام شد: [آزمایشی] پیگیری حضوری از اداره‌ی بهداشت' }).click();
    await expect(r.coach.getByRole('button', { name: 'بازگرداندن: [آزمایشی] پیگیری حضوری از اداره‌ی بهداشت' })).toBeVisible();
    await r.coach.getByRole('button', { name: 'حل شد', exact: true }).click();
    await r.coach.getByRole('dialog', { name: 'این مورد حل شد؟' }).getByRole('textbox').fill('[آزمایشی] مجوز صادر شد و محموله آماده‌ی ارسال است.');
    await r.coach.getByRole('button', { name: 'ثبت حل شدن' }).click();
    await expect(r.coach.getByText('مورد بازی نیست')).toBeVisible();
    await r.coach.getByRole('button', { name: /^حل‌شده/ }).click();
    await expect(r.coach.getByText('[آزمایشی] مجوز صادر شد و محموله آماده‌ی ارسال است.')).toBeVisible();
    const res = await company.request.get(`/api/coach/monitoring/${ids.companyId}/issues`, { headers: ORIGIN });
    expect(res.status()).toBe(403);
    await company.goto('/workspace/performance');
    await expect(company.getByText('تأخیر در صدور مجوز')).toHaveCount(0);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  const r = await roles(browser);
  const a = await accepted(browser, r, admin, '[آزمایشی] شرکت صادراتی زعفران نمونه');
  const b = await accepted(browser, r, admin, '[آزمایشی] شرکت بی‌مشکل نمونه');
  await activity(r.coach, a.ids.companyId);
  const base = `/api/coach/monitoring/${a.ids.companyId}/issues`;
  const view = await (await r.coach.request.get(base, { headers: ORIGIN })).json();
  const member = view.people.company[0]?.id ?? null;
  await post(r.coach, base, { kind: 'risk', severity: 'medium', title: '[آزمایشی] نوسان نرخ ارز و قیمت‌گذاری صادراتی', description: '[آزمایشی] قیمت‌های پیشنهادی با نرخ ارز ماه گذشته محاسبه شده است.', actions: [{ title: '[آزمایشی] بازنگری جدول قیمت با نرخ روز', owner: 'company', ownerUserId: member, dueOn: day(5) }, { title: '[آزمایشی] معرفی مشاور مالی صادرات', owner: 'team', dueOn: day(12) }] });
  const old = await post(r.coach, base, { kind: 'barrier', severity: 'low', title: '[آزمایشی] نبود کارت بازرگانی فعال', description: '', actions: [{ title: '[آزمایشی] تمدید کارت بازرگانی', owner: 'company', dueOn: day(-10) }] });
  const v2 = await (await r.coach.request.get(base, { headers: ORIGIN })).json();
  const o = v2.issues.find((i: { id: string }) => i.id === old.id);
  await post(r.coach, `${base}/${old.id}/actions/${o.actions[0].id}`, { status: 'done' }, 204).catch(() => undefined);
  const o2 = (await (await r.coach.request.get(base, { headers: ORIGIN })).json()).issues.find((i: { id: string }) => i.id === old.id);
  await r.coach.request.post(`${base}/${old.id}/resolve`, { data: { resolution: '[آزمایشی] کارت بازرگانی تمدید شد.', expectedUpdatedAt: o2.updatedAt }, headers: ORIGIN });
  await addIssue(r.coach, a.ids.companyId);

  const shots: { name: string; page: Page; url: string; all?: boolean; before?: (p: Page) => Promise<void> }[] = [
    { name: 'coach-issues', page: r.coach, url: `/coach/monitoring/${a.ids.companyId}/issues`, all: true },
    { name: 'coach-issues-empty', page: r.coach, url: `/coach/monitoring/${b.ids.companyId}/issues` },
    { name: 'coach-monitoring', page: r.coach, url: '/coach/monitoring', all: true },
  ];
  for (const theme of ['light', 'dark'] as const) {
    await r.coach.request.patch('/api/me/preferences', { data: { theme, calendar: 'jalali' }, headers: ORIGIN });
    await r.coach.context().addCookies([{ name: 'radar_theme', value: theme, url: 'http://localhost:3000' }]);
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
  // The new-issue dialog and the resolve dialog, once each.
  await r.coach.setViewportSize({ width: 1440, height: 900 });
  await r.coach.request.patch('/api/me/preferences', { data: { theme: 'light', calendar: 'jalali' }, headers: ORIGIN });
  await r.coach.context().addCookies([{ name: 'radar_theme', value: 'light', url: 'http://localhost:3000' }]);
  await r.coach.goto(`/coach/monitoring/${a.ids.companyId}/issues`);
  await r.coach.getByRole('button', { name: 'ثبت مشکل' }).click();
  await r.coach.getByRole('dialog', { name: 'ثبت مشکل یا ریسک' }).locator('#is-title').fill('[آزمایشی] کمبود نیروی فروش صادراتی');
  await r.coach.screenshot({ path: `${OUT}/coach-new-issue--desktop-light.jpg`, type: 'jpeg', quality: 80 });
  await r.coach.keyboard.press('Escape');
  await r.coach.getByRole('button', { name: 'حل شد', exact: true }).first().click();
  await r.coach.getByRole('dialog', { name: 'این مورد حل شد؟' }).getByRole('textbox').fill('[آزمایشی] جدول قیمت با نرخ روز بازنگری شد.');
  await r.coach.screenshot({ path: `${OUT}/coach-resolve--desktop-light.jpg`, type: 'jpeg', quality: 80 });
});
