import path from 'node:path';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { ACCOUNTS, signIn } from './helpers';

/** Checkpoint 3.2: Admin › Programs, the guided builder and the lifecycle; then review screenshots → docs/reviews/3.2/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/3.2');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];
const DRAFT_ID = '00000000-0000-4000-8000-000000000004';
const UPCOMING_ID = '00000000-0000-4000-8000-000000000002';
const tag = () => Math.random().toString(36).slice(2, 7);

type Detail = { id: string; updatedAt: string; status: string };

async function apiCall<T>(req: APIRequestContext, method: 'post' | 'put', url: string, data: unknown): Promise<T> {
  const res = await req[method](`/api${url}`, { data, headers: { origin: 'http://localhost:3000' } });
  expect(res.status(), `${method} ${url}: ${await res.text()}`).toBeLessThan(300);
  return (await res.json()) as T;
}

/** A complete draft through the API, so screenshot pages are filled the same way every run. */
async function makeProgram(page: Page, title: string, opts: { coach?: boolean } = {}) {
  const req = page.request;
  let p = await apiCall<Detail>(req, 'post', '/admin/programs', {
    title,
    slug: `export-${tag()}`,
    summary: '[جای‌گذار] خلاصه‌ی آزمایشی برای کارت برنامه؛ متن واقعی را مدیر وارد می‌کند.',
    description: '[جای‌گذار] توضیح آزمایشی برنامه.\n\nپاراگراف دوم آزمایشی.',
    eligibility: ['[آزمایشی] شرکت تولیدی یا خدماتی با محصول آماده', '[آزمایشی] دست‌کم یک نفر تمام‌وقت برای صادرات'],
  });
  p = await apiCall<Detail>(req, 'put', `/admin/programs/${p.id}/schedule`, { startsOn: '2027-04-21', endsOn: '2027-10-22', applyFrom: '2027-03-21', applyUntil: '2027-04-09', expectedUpdatedAt: p.updatedAt });
  p = await apiCall<Detail>(req, 'put', `/admin/programs/${p.id}/capacity`, { capacity: '25', priceKind: 'paid', priceToman: '12500000', expectedUpdatedAt: p.updatedAt });
  if (opts.coach) {
    const candidates = await (await req.get('/api/admin/programs/staff-candidates')).json() as { id: string; fullName: string; roles: string[] }[];
    const pick = (name: string, role: string) => ({ userId: candidates.find((c) => c.fullName === name)!.id, role });
    p = await apiCall<Detail>(req, 'put', `/admin/programs/${p.id}/staff`, {
      staff: [pick('مدیر ارشد آزمایشی', 'admin'), pick('کوچ آزمایشی', 'coach'), pick('کوچ و منتور آزمایشی', 'coach'), pick('منتور آزمایشی', 'mentor'), pick('عضو آزمایشی شورای راهبردی', 'council')],
      expectedUpdatedAt: p.updatedAt,
    });
  }
  return p;
}

async function pickDate(page: Page, label: string, d: string, m: string, y: string) {
  await page.getByLabel(`سال ${label}`).selectOption(y);
  await page.getByLabel(`ماه ${label}`).selectOption(m);
  await page.getByLabel(`روز ${label}`).selectOption(d);
}

test.describe('programs & activities', () => {
  test('the list filters by status and search, in the URL', async ({ page }) => {
    await signIn(page, ACCOUNTS.superAdmin);
    await page.goto('/admin/programs');
    await expect(page.getByRole('heading', { level: 1, name: 'برنامه‌ها و فعالیت‌ها' })).toBeVisible();
    await page.getByRole('button', { name: /^پیش‌نویس/ }).click();
    await expect(page).toHaveURL(/status=draft/);
    await expect(page.getByRole('table', { name: 'برنامه‌ها' }).getByRole('link', { name: '[آزمایشی] پیش‌نویس برنامه‌ی تازه' })).toBeVisible();
    await expect(page.getByRole('table', { name: 'برنامه‌ها' }).getByText('[آزمایشی] دوره‌ی برگزارشده')).toHaveCount(0);
    await page.getByLabel('جست‌وجوی برنامه').fill('هیچ برنامه‌ای با این نام');
    await expect(page.getByText('برنامه‌ای با این مشخصات پیدا نشد')).toBeVisible();
  });

  test('build a program step by step and publish it', async ({ page }) => {
    await signIn(page, ACCOUNTS.superAdmin);
    const slug = `e2e-${tag()}`;
    await page.goto('/admin/programs/new');
    await page.getByRole('button', { name: 'ساخت پیش‌نویس و ادامه' }).click();
    await expect(page.locator('#title-error')).toBeVisible();
    await page.getByLabel('نام برنامه').fill('[آزمایشی] برنامه‌ی ساخته‌شده در تست');
    await page.getByLabel('نشانی صفحه در سایت').fill(slug);
    await page.getByLabel('خلاصه').fill('[آزمایشی] خلاصه‌ی کوتاه.');
    await page.getByRole('textbox', { name: 'شرط ۱' }).fill('[آزمایشی] شرط اول');
    await page.getByRole('button', { name: 'ساخت پیش‌نویس و ادامه' }).click();

    await expect(page.getByRole('heading', { name: 'تاریخ‌ها و ثبت‌نام' })).toBeVisible();
    await pickDate(page, 'شروع ثبت‌نام', '1', '1', '1407');
    await pickDate(page, 'پایان ثبت‌نام', '15', '1', '1407');
    await expect(page.getByText('ثبت‌نام ۱۵ روز باز است')).toBeVisible();
    await pickDate(page, 'شروع برنامه', '1', '2', '1407');
    await page.getByRole('button', { name: /ذخیره و ادامه/ }).click();

    await expect(page.getByRole('heading', { name: 'ظرفیت و قیمت' })).toBeVisible();
    await page.getByLabel('ظرفیت', { exact: true }).fill('۲۰');
    await page.getByRole('radio', { name: 'پولی' }).check();
    await page.getByRole('button', { name: /ذخیره و ادامه/ }).click();
    await expect(page.locator('#priceToman-error')).toBeVisible();
    await page.getByRole('textbox', { name: 'مبلغ' }).fill('5000000');
    await expect(page.getByRole('textbox', { name: 'مبلغ' })).toHaveValue('۵٬۰۰۰٬۰۰۰');
    await page.getByRole('button', { name: /ذخیره و ادامه/ }).click();

    await expect(page.getByRole('heading', { name: 'کارکنان و کوچ‌ها' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'برداشتن مدیر ارشد آزمایشی از مسئولان برنامه' })).toBeVisible(); // the creator leads by default
    await page.getByLabel('افزودن کوچ').selectOption({ label: 'کوچ آزمایشی' });
    await page.getByRole('button', { name: /ذخیره و ادامه/ }).click();

    await expect(page.getByRole('heading', { name: 'مراحل پذیرش', exact: true })).toBeVisible();
    await page.getByRole('button', { name: /ذخیره و ادامه/ }).click();

    await expect(page.getByRole('heading', { name: 'بازبینی و انتشار' })).toBeVisible();
    await expect(page.getByText('۵٬۰۰۰٬۰۰۰ تومان').first()).toBeVisible();
    await page.getByRole('button', { name: 'انتشار برنامه' }).click();
    await expect(page.getByRole('dialog')).toContainText('صفحه‌ی برنامه‌های سایت');
    await page.getByRole('dialog').getByRole('button', { name: 'انتشار' }).click();
    await expect(page.getByText('برنامه منتشر شد')).toBeVisible();
    await expect(page.getByText('اکنون: پیش رو')).toBeVisible();

    const pub = await page.request.get(`/api/programs/public/${slug}`);
    expect(pub.status()).toBe(200);

    await page.getByRole('button', { name: 'برگرداندن به پیش‌نویس' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'برگرداندن به پیش‌نویس' }).click();
    await expect(page.getByText('اکنون: پیش‌نویس')).toBeVisible();
    expect((await page.request.get(`/api/programs/public/${slug}`)).status()).toBe(404);
    await expect(page.getByText('وضعیت تغییر کرد').first()).toBeVisible();
  });

  test('moving to another step saves the current one', async ({ page }) => {
    await signIn(page, ACCOUNTS.superAdmin);
    const p = await makeProgram(page, `[آزمایشی] ذخیره با جابه‌جایی ${tag()}`);
    await page.goto(`/admin/programs/${p.id}/setup?step=capacity`);
    await page.getByLabel('ظرفیت', { exact: true }).fill('40');
    await page.getByRole('link', { name: /کارکنان و کوچ‌ها/ }).click();
    await expect(page.getByRole('heading', { name: 'کارکنان و کوچ‌ها' })).toBeVisible();
    await expect(page.getByRole('complementary').getByText('۴۰ شرکت')).toBeVisible();
  });

  test('a draft without the essentials cannot be published', async ({ page }) => {
    await signIn(page, ACCOUNTS.superAdmin);
    await page.goto(`/admin/programs/${DRAFT_ID}/setup?step=review`);
    await expect(page.getByRole('button', { name: 'انتشار برنامه' })).toBeDisabled();
    await expect(page.getByText('بازه‌ی ثبت‌نام').first()).toBeVisible();
    const res = await page.request.put(`/api/admin/programs/${DRAFT_ID}/status`, {
      data: { status: 'upcoming', expectedUpdatedAt: new Date().toISOString() },
      headers: { origin: 'http://localhost:3000' },
    });
    expect([400, 409]).toContain(res.status());
  });

  test('an edit based on an old version is refused, not overwritten', async ({ page }) => {
    await signIn(page, ACCOUNTS.superAdmin);
    const p = await makeProgram(page, `[آزمایشی] ویرایش هم‌زمان ${tag()}`);
    await page.goto(`/admin/programs/${p.id}/setup?step=capacity`);
    await apiCall(page.request, 'put', `/admin/programs/${p.id}/capacity`, { capacity: '30', priceKind: 'free', priceToman: '', expectedUpdatedAt: p.updatedAt });
    await page.getByLabel('ظرفیت', { exact: true }).fill('35');
    await page.getByRole('button', { name: /ذخیره و ادامه/ }).click();
    await expect(page.getByText('این برنامه در این فاصله تغییر کرده است')).toBeVisible();
    await page.getByRole('button', { name: 'بارگذاری آخرین نسخه' }).click();
    await expect(page.getByLabel('ظرفیت', { exact: true })).toHaveValue('۳۰');
  });

  test('a published program cannot lose what publishing needed', async ({ page }) => {
    await signIn(page, ACCOUNTS.superAdmin);
    const p = await makeProgram(page, `[آزمایشی] منتشرشده ${tag()}`, { coach: true });
    const live = await apiCall<Detail>(page.request, 'put', `/admin/programs/${p.id}/status`, { status: 'upcoming', expectedUpdatedAt: p.updatedAt });
    const res = await page.request.put(`/api/admin/programs/${p.id}/capacity`, {
      data: { capacity: '', priceKind: 'free', priceToman: '', expectedUpdatedAt: live.updatedAt },
      headers: { origin: 'http://localhost:3000' },
    });
    expect(res.status()).toBe(400);
    expect(await res.text()).toContain('ظرفیت برنامه');
  });

  test('a finance admin has no programs section; non-managers cannot build', async ({ page }) => {
    await signIn(page, ACCOUNTS.financeAdmin);
    await page.goto('/admin/programs');
    await expect(page.getByRole('heading', { level: 1, name: 'برنامه‌ها و فعالیت‌ها' })).toHaveCount(0);
    const res = await page.request.get('/api/admin/programs');
    expect(res.status()).toBe(403);
  });
});

test('screenshots', async ({ page }) => {
  test.setTimeout(240_000);
  await signIn(page, ACCOUNTS.superAdmin);
  const full = await makeProgram(page, '[آزمایشی] شتاب‌دهی صادرات بهار ۱۴۰۶', { coach: true });
  const partial = await makeProgram(page, '[آزمایشی] برنامه‌ی نیمه‌کاره');
  const shots: { name: string; url: string; all?: boolean; before?: (p: Page) => Promise<void> }[] = [
    { name: 'programs', url: '/admin/programs', all: true },
    { name: 'program', url: `/admin/programs/${full.id}`, all: true },
    { name: 'program-live', url: `/admin/programs/${UPCOMING_ID}` },
    { name: 'setup-general', url: `/admin/programs/${full.id}/setup?step=general`, all: true },
    { name: 'setup-schedule', url: `/admin/programs/${full.id}/setup?step=schedule`, all: true },
    { name: 'setup-capacity', url: `/admin/programs/${full.id}/setup?step=capacity`, all: true },
    { name: 'setup-staff', url: `/admin/programs/${full.id}/setup?step=staff`, all: true },
    { name: 'setup-admission', url: `/admin/programs/${full.id}/setup?step=admission` },
    { name: 'setup-review', url: `/admin/programs/${full.id}/setup?step=review`, all: true },
    { name: 'setup-review-missing', url: `/admin/programs/${partial.id}/setup?step=review` },
    { name: 'program-new', url: '/admin/programs/new' },
    {
      name: 'publish-dialog',
      url: `/admin/programs/${full.id}/setup?step=review`,
      before: async (p) => {
        await p.getByRole('button', { name: 'انتشار برنامه' }).click();
        await expect(p.getByRole('dialog')).toBeVisible();
      },
    },
  ];
  for (const theme of ['light', 'dark'] as const) {
    await page.request.patch('/api/me/preferences', { data: { theme }, headers: { origin: 'http://localhost:3000' } });
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const s of shots) {
        if (!s.all && !(vp.name === 'desktop' && theme === 'light')) continue;
        await page.goto(s.url);
        await page.waitForLoadState('networkidle');
        if (s.before) await s.before(page);
        await page.screenshot({ path: `${OUT}/${s.name}--${vp.name}-${theme}.jpg`, fullPage: !s.before, type: 'jpeg', quality: 80 });
      }
    }
  }
  // Mobile states: validation errors on a new program, an empty search.
  await page.request.patch('/api/me/preferences', { data: { theme: 'light' }, headers: { origin: 'http://localhost:3000' } });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/admin/programs/new');
  await page.getByRole('button', { name: 'ساخت پیش‌نویس و ادامه' }).click();
  await expect(page.locator('#title-error')).toBeVisible();
  await page.screenshot({ path: `${OUT}/program-new-errors--mobile-light.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
  await page.goto('/admin/programs?q=zzzz');
  await expect(page.getByText('برنامه‌ای با این مشخصات پیدا نشد')).toBeVisible();
  await page.screenshot({ path: `${OUT}/programs-empty--mobile-light.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
});
