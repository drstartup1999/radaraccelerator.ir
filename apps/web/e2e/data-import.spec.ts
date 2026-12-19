import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN } from './company-helpers';
import { staff } from './admission-helpers';

/** Checkpoint 7.3c: import and export (P-64) → docs/reviews/7.3c/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/7.3c');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

const staffCsv = (s: string) =>
  `\uFEFFنام,تلفن همراه,ایمیل,نقش\r\n[آزمایشی] کوچ وارداتی,0936${s}1,coach.import@example.com,کوچ\r\n[آزمایشی] منتور وارداتی,0936${s}2,,منتور، شورا\r\n[آزمایشی] تکرار,0936${s}1,,کوچ\r\n[آزمایشی] بی‌نقش,0936${s}3,,مدیر\r\n[آزمایشی] کوچ قدیمی,09000000011,,کوچ\r\n`;

async function uploadJob(page: Page, target: string, name: string, body: string) {
  const res = await page.request.post(`/api/admin/reports/imports?${new URLSearchParams({ target, name })}`, { data: Buffer.from(body, 'utf8'), headers: { ...ORIGIN, 'Content-Type': 'application/octet-stream' } });
  expect(res.status()).toBe(201);
  return res.json();
}

test('a system admin imports staff from CSV through mapping and preview', async ({ browser }) => {
  test.setTimeout(120_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  await admin.goto('/admin/reports');
  await admin.getByRole('link', { name: /ورود و خروج داده/ }).click();
  await admin.waitForURL('**/admin/reports/data');
  await expect(admin.getByRole('heading', { name: 'ورود و خروج داده', level: 1 })).toBeVisible();

  const s = String(Date.now()).slice(-6);
  const card = admin.getByRole('group', { name: 'کاربران کارشناس' });
  await card.getByRole('button', { name: 'بارگذاری فایل' }).click();
  await admin.locator('#file-users').setInputFiles({ name: 'staff.csv', mimeType: 'text/csv', buffer: Buffer.from(staffCsv(s), 'utf8') });
  await admin.getByRole('button', { name: 'ادامه: نگاشت ستون‌ها' }).click();
  await admin.waitForURL(/\/admin\/reports\/data\/imports\//);
  await expect(admin.getByRole('heading', { name: 'کدام ستون فایل، کدام فیلد است؟' })).toBeVisible();
  await expect(admin.getByRole('combobox', { name: 'ستون فایل برای موبایل' })).toHaveValue('1');

  // Unmapping a required field is caught before any row is read.
  await admin.getByRole('combobox', { name: 'ستون فایل برای موبایل' }).selectOption('');
  await admin.getByRole('button', { name: 'بررسی ردیف‌ها' }).click();
  await expect(admin.getByText('نگاشت کامل نیست')).toBeVisible();
  await admin.getByRole('combobox', { name: 'ستون فایل برای موبایل' }).selectOption({ label: 'تلفن همراه' });
  await admin.getByRole('button', { name: 'بررسی ردیف‌ها' }).click();
  await expect(admin.getByRole('table', { name: 'نتیجه‌ی بررسی ردیف‌ها' })).toBeVisible();
  await expect(admin.getByText(/نقش ناشناخته: مدیر/)).toBeVisible();
  await expect(admin.getByText(/از قبل هست/)).toBeVisible();

  await admin.getByRole('button', { name: 'ورود ۲ ردیف' }).click();
  await admin.getByRole('dialog').getByRole('button', { name: 'ورود ۲ ردیف' }).click();
  await expect(admin.getByText('ورود انجام شد')).toBeVisible();
  await expect(admin.getByText('ثبت شد', { exact: true }).first()).toBeVisible();
  const problems = await admin.request.get(admin.url().replace('/admin/reports/data/imports/', '/api/admin/reports/imports/') + '/problems', { headers: ORIGIN });
  expect((await problems.text()).split('\r\n').filter(Boolean)).toHaveLength(4);

  // The finance admin may export but not import.
  const fin = await staff(browser, ACCOUNTS.financeAdmin);
  expect((await fin.request.get('/api/admin/reports/data', { headers: ORIGIN })).status()).toBe(403);
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(600_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  const s = String(Date.now()).slice(-6);
  const mapping = await uploadJob(admin, 'users', 'کارشناسان-آذر.csv', staffCsv(s));
  const preview = await uploadJob(admin, 'users', 'کارشناسان-آذر.csv', staffCsv(String(Number(s) + 1).padStart(6, '0')));
  const previewed = await (await admin.request.put(`/api/admin/reports/imports/${preview.id}/mapping`, { data: { mapping: preview.mapping, version: preview.version }, headers: ORIGIN })).json();
  const partners = `نام سازمان,معرفی کوتاه,دسته‌ها,شرح خدمات,کشورها,تلفن\n[آزمایشی] حمل‌ونقل نمونه ${s},حمل دریایی و زمینی به کشورهای همسایه,"لجستیک، حمل‌ونقل و فورواردری",فورواردری، ترخیص و بیمه‌ی بار,"عراق، امارات",03100000000\n[آزمایشی] بیمه‌ی نمونه ${s},بیمه‌ی بار صادراتی و اعتبار خریدار,بیمه,بیمه‌ی باربری و اعتبار صادراتی,,\n`;
  const pj = await uploadJob(admin, 'partners', 'شرکا.csv', partners);
  const pp = await (await admin.request.put(`/api/admin/reports/imports/${pj.id}/mapping`, { data: { mapping: pj.mapping, version: pj.version }, headers: ORIGIN })).json();
  const done = await (await admin.request.post(`/api/admin/reports/imports/${pj.id}/commit`, { data: { version: pp.version }, headers: ORIGIN })).json();
  expect(done.counts.created, JSON.stringify(done.rows)).toBe(2);

  const shoot = async (page: Page, name: string, url: string, all: boolean, after?: (p: Page) => Promise<void>) => {
    for (const theme of ['light', 'dark'] as const) {
      await page.context().addCookies([{ name: 'radar_theme', value: theme, url: 'http://localhost:3000' }]);
      await page.request.patch('/api/me/preferences', { data: { theme, calendar: 'jalali' }, headers: ORIGIN });
      for (const vp of VIEWPORTS) {
        if (!all && !(theme === 'light' ? vp.name !== 'tablet' : vp.name === 'mobile')) continue;
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(url);
        await page.waitForLoadState('networkidle');
        if (after) await after(page);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(300);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${name} ${vp.name} has horizontal overflow`).toBeLessThanOrEqual(0);
        await page.screenshot({ path: `${OUT}/${name}--${vp.name}-${theme}.jpg`, fullPage: !after, type: 'jpeg', quality: 80 });
      }
    }
    await page.context().addCookies([{ name: 'radar_theme', value: 'light', url: 'http://localhost:3000' }]);
    await page.request.patch('/api/me/preferences', { data: { theme: 'light', calendar: 'jalali' }, headers: ORIGIN });
    await page.setViewportSize({ width: 1440, height: 900 });
  };
  await shoot(admin, 'reports-home', '/admin/reports', false);
  await shoot(admin, 'data', '/admin/reports/data', true);
  await shoot(admin, 'data-upload', '/admin/reports/data', false, async (p) => {
    await p.getByRole('button', { name: 'بارگذاری فایل' }).first().click();
  });
  await shoot(admin, 'import-mapping', `/admin/reports/data/imports/${mapping.id}`, true);
  await shoot(admin, 'import-preview', `/admin/reports/data/imports/${previewed.id}`, true);
  await shoot(admin, 'import-done', `/admin/reports/data/imports/${done.id}`, false);
  const fin = await staff(browser, ACCOUNTS.financeAdmin);
  await shoot(fin, 'data-finance', '/admin/reports/data', false);
  // Leave nothing half-done behind.
  for (const j of [mapping, previewed]) {
    const cur = await (await admin.request.get(`/api/admin/reports/imports/${j.id}`, { headers: ORIGIN })).json();
    await admin.request.post(`/api/admin/reports/imports/${j.id}/cancel`, { data: { version: cur.version }, headers: ORIGIN });
  }
});
