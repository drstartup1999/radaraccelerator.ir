import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { ORIGIN } from './company-helpers';
import { staff } from './admission-helpers';

/** Checkpoint 7.3d: internal CRM (P-65) → docs/reviews/7.3d/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/7.3d');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

const ymd = (offsetDays: number) => new Date(Date.now() + offsetDays * 86_400_000 + 3.5 * 3_600_000).toISOString().slice(0, 10);
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');

/** Creates (or finds) a sample record by name; samples are clearly marked [آزمایشی]. */
async function sample(page: Page, body: Record<string, unknown>): Promise<string> {
  const res = await page.request.post('/api/admin/crm', { data: body, headers: ORIGIN });
  if (res.status() === 201) return (await res.json()).id;
  expect(res.status()).toBe(409);
  const list = await (await page.request.get(`/api/admin/crm?${new URLSearchParams({ q: String(body.name) })}`, { headers: ORIGIN })).json();
  return list.rows.find((r: { name: string }) => r.name === body.name).id;
}

test('a coach records a relationship, a meeting and a contact; the admin sees the same record', async ({ browser }) => {
  test.setTimeout(120_000);
  const coach = await staff(browser, ACCOUNTS.coach);
  await coach.goto('/coach/companies');
  await coach.getByRole('link', { name: 'CRM داخلی' }).click();
  await coach.waitForURL('**/coach/companies/crm');
  await expect(coach.getByRole('heading', { name: 'CRM داخلی', level: 1 })).toBeVisible();

  const name = `[آزمایشی] نهاد نمونه ${Date.now().toString().slice(-6)}`;
  await coach.getByRole('link', { name: 'رابطه‌ی تازه' }).first().click();
  await coach.waitForURL('**/coach/companies/crm/new');
  await coach.getByRole('button', { name: 'ثبت رابطه' }).click();
  await expect(coach.getByText(/دست‌کم ۲ نویسه/).first()).toBeVisible();
  await coach.locator('#crm-new-name').fill(name);
  await coach.locator('#crm-new-category').selectOption({ label: 'سازمان و نهاد' });
  await coach.locator('#crm-new-owner').selectOption({ label: 'کوچ آزمایشی' });
  await coach.getByRole('button', { name: 'ثبت رابطه' }).click();
  await coach.waitForURL(/\/coach\/companies\/crm\/[0-9a-f-]{36}$/);
  await expect(coach.getByRole('heading', { name, level: 1 })).toBeVisible();
  await expect(coach.getByText('رابطه ثبت شد')).toBeVisible();

  const log = coach.getByRole('region', { name: 'ثبت پیگیری یا ارتباط' });
  await log.getByText('جلسه', { exact: true }).click();
  await log.locator('#crm-subject').fill('جلسه‌ی آشنایی');
  await log.locator('#crm-body').fill('معرفی برنامه‌ی رادار و زمینه‌های همکاری.');
  await log.locator('#crm-follow').selectOption('set');
  await expect(log.getByRole('button', { name: 'ثبت در تاریخچه' })).toBeDisabled();
  const year = log.getByLabel('سال تاریخ پیگیری بعدی');
  const years = await year.locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value).filter(Boolean));
  await year.selectOption(years[years.length - 1]!);
  await log.getByLabel('ماه تاریخ پیگیری بعدی').selectOption('1');
  await log.getByLabel('روز تاریخ پیگیری بعدی').selectOption('10');
  await coach.getByRole('button', { name: 'ثبت در تاریخچه' }).click();
  await expect(coach.getByText('در تاریخچه ثبت شد')).toBeVisible();
  await expect(coach.getByText('جلسه‌ی آشنایی')).toBeVisible();
  await expect(coach.getByText('تاریخ پیگیری بعدی تغییر کرد')).toBeVisible();

  await coach.getByRole('button', { name: 'مخاطب', exact: true }).click();
  const dlg = coach.getByRole('dialog');
  await dlg.locator('#cc-name').fill('مخاطب نمونه');
  await dlg.locator('#cc-title').fill('مسئول روابط عمومی');
  await dlg.getByRole('button', { name: 'ذخیره' }).click();
  await expect(coach.getByText('مسئول روابط عمومی')).toBeVisible();

  await coach.locator('#crm-doc-subject').fill('پیش‌نویس تفاهم‌نامه');
  await coach.locator('#crm-doc-file').setInputFiles({ name: 'تفاهم‌نامه.pdf', mimeType: 'application/pdf', buffer: PDF });
  await expect(coach.getByRole('link', { name: /تفاهم‌نامه\.pdf/ })).toBeVisible();

  // The admin sees the same record; a finance admin has no access to the section.
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  await admin.goto(`/admin/companies/crm?${new URLSearchParams({ q: name })}`);
  await admin.getByRole('link', { name }).first().click();
  await expect(admin.getByText('جلسه‌ی آشنایی')).toBeVisible();
  const fin = await staff(browser, ACCOUNTS.financeAdmin);
  expect((await fin.request.get('/api/admin/crm', { headers: ORIGIN })).status()).toBe(403);
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(600_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  const me = await (await admin.request.get('/api/me', { headers: ORIGIN })).json();
  const owners = (await (await admin.request.get('/api/admin/crm', { headers: ORIGIN })).json()).owners as { id: string; name: string }[];
  const coachId = owners.find((o) => o.name === 'کوچ آزمایشی')?.id ?? '';
  const main = await sample(admin, { name: '[آزمایشی] سازمان نمونه‌ی الف', category: 'institution', status: 'contacting', ownerId: me.id, city: '[نمونه] شهر', phone: '031-00000000', email: 'info@example.org', website: 'https://example.org', summary: 'نمونه‌ی آزمایشی برای بازبینی صفحه؛ اطلاعات واقعی نیست.', nextFollowUp: ymd(-2) });
  await sample(admin, { name: '[آزمایشی] شریک بالقوه‌ی ب', category: 'partner', status: 'new', ownerId: coachId, nextFollowUp: ymd(3) });
  await sample(admin, { name: '[آزمایشی] حامی نمونه‌ی ج', category: 'supporter', status: 'active', ownerId: me.id, nextFollowUp: ymd(20) });
  await sample(admin, { name: '[آزمایشی] شرکت بالقوه‌ی د', category: 'prospect', status: 'on_hold' });
  await sample(admin, { name: '[آزمایشی] مخاطب تجاری ه', category: 'contact', status: 'closed', ownerId: coachId });
  const detail = await (await admin.request.get(`/api/admin/crm/${main}`, { headers: ORIGIN })).json();
  if (detail.entries.length < 3) {
    await admin.request.post(`/api/admin/crm/${main}/contacts`, { data: { name: '[نمونه] مخاطب اول', title: 'مدیر روابط بین‌الملل', phone: '031-00000001', email: 'contact@example.org' }, headers: ORIGIN });
    await admin.request.post(`/api/admin/crm/${main}/entries`, { data: { kind: 'call', subject: 'تماس اولیه', body: 'هماهنگی برای جلسه‌ی معرفی برنامه.', occurredOn: ymd(-12) }, headers: ORIGIN });
    await admin.request.post(`/api/admin/crm/${main}/entries`, { data: { kind: 'meeting', subject: 'جلسه‌ی معرفی برنامه', body: 'زمینه‌های همکاری مرور شد؛ قرار شد پیش‌نویس تفاهم‌نامه فرستاده شود.', occurredOn: ymd(-9) }, headers: ORIGIN });
    await admin.request.post(`/api/admin/crm/${main}/documents?${new URLSearchParams({ name: 'پیش‌نویس-تفاهم‌نامه.pdf', subject: 'پیش‌نویس تفاهم‌نامه' })}`, { data: PDF, headers: { ...ORIGIN, 'Content-Type': 'application/octet-stream' } });
  }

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
  await shoot(admin, 'crm-list', '/admin/companies/crm?q=%5B%D8%A2%D8%B2%D9%85%D8%A7%DB%8C%D8%B4%DB%8C%5D', true);
  await shoot(admin, 'crm-overdue', '/admin/companies/crm?due=overdue', false);
  await shoot(admin, 'crm-record', `/admin/companies/crm/${main}`, true);
  await shoot(admin, 'crm-edit', `/admin/companies/crm/${main}`, false, async (p) => {
    await p.getByRole('button', { name: 'ویرایش اطلاعات' }).click();
  });
  await shoot(admin, 'crm-new', '/admin/companies/crm/new', false);
  await shoot(admin, 'crm-empty-search', '/admin/companies/crm?q=zzzz-none', false);
  const coach = await staff(browser, ACCOUNTS.coach);
  await shoot(coach, 'coach-crm', '/coach/companies/crm?owner=me', true);
  await shoot(coach, 'coach-companies-tabs', '/coach/companies', false);
});
