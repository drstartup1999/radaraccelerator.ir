import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN } from './company-helpers';
import { staff } from './admission-helpers';

/** Checkpoint 7.1a: course prices, tax and charges, payment gateway and discount codes (P-56) → docs/reviews/7.1a/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/7.1a');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];
const COURSES = [
  { title: '[آزمایشی] مذاکره با خریدار خارجی', status: 'published' },
  { title: '[آزمایشی] بازاریابی دیجیتال بین‌المللی', status: 'published' },
  { title: '[آزمایشی] اسناد و تشریفات گمرکی', status: 'draft' },
];

/** Courses to price (created once through the admin learning API). */
async function courses(admin: Page): Promise<Record<string, string>> {
  const view = await (await admin.request.get('/api/admin/finance/pricing', { headers: ORIGIN })).json();
  const out: Record<string, string> = {};
  for (const c of view.courses as { courseId: string; courseTitle: string }[]) out[c.courseTitle] = c.courseId;
  for (const c of COURSES) {
    if (out[c.title]) continue;
    const res = await admin.request.post('/api/admin/learning/courses', { data: { title: c.title, summary: '[آزمایشی] خلاصه‌ی دوره.', objectives: [], status: c.status, programIds: [], version: null }, headers: ORIGIN });
    expect(res.status()).toBe(201);
    out[c.title] = (await res.json()).id;
  }
  return out;
}

test.describe('finance', () => {
  test('the finance admin prices a course, sets tax and the test gateway and creates a discount code', async ({ browser }) => {
    test.setTimeout(240_000);
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    const ids = await courses(admin);
    const fin = await staff(browser, ACCOUNTS.financeAdmin);
    const title = '[آزمایشی] مذاکره با خریدار خارجی';
    await fin.goto('/admin/finance/pricing');
    await fin.getByRole('button', { name: `ویرایش قیمت ${title}` }).click();
    const dialog = fin.getByRole('dialog', { name: `قیمت «${title}»` });
    const id8 = ids[title]!.slice(0, 8);
    await dialog.locator(`#pr-${id8}-price`).fill('۱۸۵۰۰۰۰');
    await expect(dialog.locator(`#pr-${id8}-price`)).toHaveValue('۱٬۸۵۰٬۰۰۰');
    await dialog.locator(`#pr-${id8}-status`).selectOption('on_sale');
    await dialog.getByRole('button', { name: 'ذخیره' }).click();
    await expect(dialog).toBeHidden();
    await expect(fin.getByRole('listitem').filter({ hasText: title }).getByText('۱٬۸۵۰٬۰۰۰ تومان', { exact: true })).toBeVisible();

    await fin.goto('/admin/finance/settings');
    if (!(await fin.locator('#ch-0-label').count())) await fin.getByRole('button', { name: 'ردیف تازه' }).click();
    await fin.locator('#ch-0-percent').fill('۱۰');
    await fin.getByRole('button', { name: 'ذخیره‌ی مالیات' }).click();
    await expect(fin.getByText('تنظیمات مالیات ذخیره شد')).toBeVisible();
    const gw = fin.getByRole('switch', { name: 'پرداخت آنلاین فعال است' });
    if (!(await gw.isChecked())) await gw.check();
    await fin.getByRole('button', { name: 'ذخیره‌ی درگاه' }).click();
    await expect(fin.getByText('تنظیمات درگاه ذخیره شد')).toBeVisible();

    const code = `T${Date.now().toString(36).toUpperCase()}`;
    await fin.goto('/admin/finance/discounts/new');
    await fin.locator('#dc-code').fill(code.toLowerCase());
    await fin.locator('#dc-percent').fill('20');
    await fin.locator('#dc-audience').selectOption('graduated');
    await fin.getByRole('button', { name: 'ساخت کد' }).click();
    await expect(fin.getByText('کد تخفیف ساخته شد')).toBeVisible();
    await expect(fin.getByRole('heading', { name: code })).toBeVisible();
    await fin.goto('/admin/finance/discounts');
    await expect(fin.getByText(code)).toBeVisible();

    // A coach has no finance area at all.
    const coach = await staff(browser, ACCOUNTS.coach);
    expect((await coach.request.get('/api/admin/finance', { headers: ORIGIN })).status()).toBe(403);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  const ids = await courses(admin);
  const fin = await staff(browser, ACCOUNTS.financeAdmin);
  const put = async (url: string, data: object) => {
    const res = await fin.request.put(`/api${url}`, { data, headers: ORIGIN });
    expect(res.status(), url).toBe(200);
    return res.json();
  };
  let pricing = await (await fin.request.get('/api/admin/finance/pricing', { headers: ORIGIN })).json();
  const v = (id: string) => pricing.courses.find((c: { courseId: string }) => c.courseId === id).version;
  const prices: [string, string, string][] = [
    ['[آزمایشی] مذاکره با خریدار خارجی', '1850000', 'on_sale'],
    ['[آزمایشی] بازاریابی دیجیتال بین‌المللی', '2400000', 'paused'],
    ['[آزمایشی] اسناد و تشریفات گمرکی', '950000', 'draft'],
  ];
  for (const [t, p, s] of prices) pricing = await put(`/admin/finance/pricing/${ids[t]}`, { priceToman: p, status: s, version: v(ids[t]!) });
  let settings = await (await fin.request.get('/api/admin/finance/settings', { headers: ORIGIN })).json();
  settings = await put('/admin/finance/settings/charges', { charges: [{ label: 'مالیات بر ارزش افزوده', percent: '10', base: 'after_discount', enabled: true }, { label: '[آزمایشی] عوارض', percent: '1.5', base: 'base', enabled: false }], version: settings.charges.version });
  await put('/admin/finance/settings/gateway', { enabled: true, provider: 'test', merchantId: '', version: settings.gateway.version });
  const list = await (await fin.request.get('/api/admin/finance/discounts', { headers: ORIGIN })).json();
  const ensure = async (data: Record<string, unknown>) => {
    if (list.codes.some((c: { code: string }) => c.code === data.code)) return list.codes.find((c: { code: string }) => c.code === data.code);
    const res = await fin.request.post('/api/admin/finance/discounts', { data, headers: ORIGIN });
    expect(res.status()).toBe(201);
    return res.json();
  };
  const base = { description: '', amountToman: '', maxDiscountToman: '', validFrom: '', validTo: '', maxUses: '', oncePerCompany: true, companyId: '', offeringIds: [], active: true };
  const grad = await ensure({ ...base, code: 'GRAD-1405', description: '[آزمایشی] تخفیف فارغ‌التحصیلان', kind: 'percent', percent: '30', maxDiscountToman: '1000000', validTo: '2027-03-20', audience: 'graduated' });
  await ensure({ ...base, code: 'WELCOME-50', kind: 'fixed', amountToman: '200000', maxUses: '100', audience: 'registered', offeringIds: [ids['[آزمایشی] مذاکره با خریدار خارجی']] });
  await ensure({ ...base, code: 'EXPO-OLD', kind: 'percent', percent: '15', validFrom: '2026-01-01', validTo: '2026-03-01', audience: 'all' });

  const shots: { name: string; url: string; all?: boolean }[] = [
    { name: 'finance-overview', url: '/admin/finance', all: true },
    { name: 'finance-pricing', url: '/admin/finance/pricing', all: true },
    { name: 'finance-discounts', url: '/admin/finance/discounts', all: true },
    { name: 'finance-discount-edit', url: `/admin/finance/discounts/${grad.id}`, all: true },
    { name: 'finance-settings', url: '/admin/finance/settings', all: true },
  ];
  for (const theme of ['light', 'dark'] as const) {
    await fin.request.patch('/api/me/preferences', { data: { theme, calendar: 'jalali' }, headers: ORIGIN });
    await fin.context().addCookies([{ name: 'radar_theme', value: theme, url: 'http://localhost:3000' }]);
    for (const vp of VIEWPORTS) {
      for (const sh of shots) {
        if (!sh.all && !(theme === 'light' && (vp.name === 'desktop' || vp.name === 'mobile'))) continue;
        await fin.setViewportSize({ width: vp.width, height: vp.height });
        await fin.goto(sh.url);
        await fin.waitForLoadState('networkidle');
        await fin.evaluate(() => document.fonts.ready);
        await fin.waitForTimeout(300);
        const overflow = await fin.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${sh.name} ${vp.name} has horizontal overflow`).toBeLessThanOrEqual(0);
        await fin.screenshot({ path: `${OUT}/${sh.name}--${vp.name}-${theme}.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
      }
    }
  }
  await fin.setViewportSize({ width: 1440, height: 900 });
  await fin.request.patch('/api/me/preferences', { data: { theme: 'light', calendar: 'jalali' }, headers: ORIGIN });
  await fin.context().addCookies([{ name: 'radar_theme', value: 'light', url: 'http://localhost:3000' }]);
  await fin.goto('/admin/finance/pricing');
  await fin.getByRole('button', { name: 'ویرایش قیمت [آزمایشی] مذاکره با خریدار خارجی' }).click();
  await fin.waitForTimeout(300);
  await fin.screenshot({ path: `${OUT}/finance-price-dialog--desktop-light.jpg`, type: 'jpeg', quality: 80 });
  await fin.goto('/admin/finance/discounts/new');
  await fin.waitForLoadState('networkidle');
  await fin.screenshot({ path: `${OUT}/finance-discount-new--desktop-light.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
});
