import path from 'node:path';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { ACCOUNTS, signIn } from './helpers';

/** Checkpoint 3.3: Admin › Reports & System › form & assessment templates; then review screenshots → docs/reviews/3.3/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/3.3');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];
const tag = () => Math.random().toString(36).slice(2, 7);
const id = () => `${tag()}${tag()}`;
const ORIGIN = { origin: 'http://localhost:3000' };

type Detail = { id: string; updatedAt: string };

async function apiCall<T>(req: APIRequestContext, method: 'post' | 'put', url: string, data: unknown): Promise<T> {
  const res = await req[method](`/api${url}`, { data, headers: ORIGIN });
  expect(res.status(), `${method} ${url}: ${await res.text()}`).toBeLessThan(300);
  return (await res.json()) as T;
}

/** An interview evaluation form with placeholder wording, published once and then edited again. */
async function makeTemplate(page: Page, name: string, opts: { publish?: boolean; editAfter?: boolean } = {}) {
  const req = page.request;
  let t = await apiCall<Detail>(req, 'post', '/admin/templates', {
    name,
    purpose: 'interview',
    description: '[جای‌گذار] فرم آزمایشی؛ پرسش‌ها و وزن‌های واقعی را تیم پذیرش تعیین می‌کند.',
  });
  const choice = (labels: string[]) => labels.map((label) => ({ id: id(), label }));
  const definition = {
    scoring: { min: 1, max: 5 },
    sections: [
      {
        id: id(),
        title: 'اطلاعات مصاحبه',
        description: '[جای‌گذار] پیش از شروع مصاحبه پر شود.',
        fields: [
          { id: id(), type: 'short_text', label: 'نام نماینده‌ی شرکت', required: true },
          { id: id(), type: 'date', label: 'تاریخ مصاحبه', required: true },
          { id: id(), type: 'single_choice', label: 'نوع مصاحبه', required: true, options: choice(['حضوری', 'آنلاین']) },
        ],
      },
      {
        id: id(),
        title: 'ارزیابی',
        description: '[آزمایشی] معیارها و وزن‌ها نمونه‌اند.',
        fields: [
          { id: id(), type: 'score', label: '[آزمایشی] آمادگی محصول برای صادرات', required: true, weight: 3 },
          { id: id(), type: 'score', label: '[آزمایشی] شناخت بازار هدف', required: true, weight: 2, help: 'آیا بازار، رقبا و مشتری هدف را می‌شناسد؟' },
          { id: id(), type: 'score', label: '[آزمایشی] توان تیم', required: true, weight: 2 },
          { id: id(), type: 'score', label: '[آزمایشی] تعهد به برنامه', required: true, weight: 1 },
          { id: id(), type: 'yes_no', label: 'برای مرحله‌ی بعد پیشنهاد می‌شود؟', required: true },
          { id: id(), type: 'long_text', label: 'یادداشت ارزیاب', required: false },
        ],
      },
    ],
  };
  t = await apiCall<Detail>(req, 'put', `/admin/templates/${t.id}/draft`, { definition, expectedUpdatedAt: t.updatedAt });
  if (opts.publish) t = await apiCall<Detail>(req, 'post', `/admin/templates/${t.id}/versions`, { note: 'نسخه‌ی اول برای دوره‌ی آزمایشی.', expectedUpdatedAt: t.updatedAt });
  if (opts.editAfter) {
    definition.sections[1]!.fields.push({ id: id(), type: 'multi_choice', label: 'نقاط قوت برجسته', required: false, options: choice(['محصول', 'تیم', 'بازار', 'مالی']) } as never);
    t = await apiCall<Detail>(req, 'put', `/admin/templates/${t.id}/draft`, { definition, expectedUpdatedAt: t.updatedAt });
  }
  return t;
}

const saved = (page: Page) => expect(page.getByText('پیش‌نویس ذخیره شد')).toBeVisible({ timeout: 10_000 });

test.describe('form & assessment templates', () => {
  test('reports hub links to templates only for those who may see them', async ({ page }) => {
    await signIn(page, ACCOUNTS.superAdmin);
    await page.goto('/admin/reports');
    await page.getByRole('link', { name: /قالب‌های فرم و ارزیابی/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'قالب‌های فرم و ارزیابی' })).toBeVisible();

    await signIn(page, ACCOUNTS.financeAdmin);
    await page.goto('/admin/reports');
    await expect(page.getByRole('heading', { level: 1, name: 'گزارش‌ها و مدیریت سیستم' })).toBeVisible();
    await expect(page.getByText('قالب‌های فرم و ارزیابی')).toHaveCount(0);
    // Admin pages stream behind the workspace loading screen, so the not-found page arrives with the stream.
    await page.goto('/admin/reports/templates');
    await expect(page.getByRole('heading', { name: 'این صفحه پیدا نشد' })).toBeVisible();
  });

  test('builds a form, autosaves, previews the weighted score and publishes a version', async ({ page }) => {
    test.setTimeout(90_000);
    await signIn(page, ACCOUNTS.superAdmin);
    await page.goto('/admin/reports/templates/new');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'ساخت و رفتن به فرم‌ساز' }).click();
    await expect(page.getByText('نام قالب را کامل بنویسید.')).toBeVisible();
    const name = `[آزمایشی] فرم ${tag()}`;
    await page.getByLabel('نام قالب').fill(name);
    await page.getByLabel('کاربرد').selectOption('cv_review');
    await page.getByRole('button', { name: 'ساخت و رفتن به فرم‌ساز' }).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await expect(page.getByText('فرم هنوز خالی است')).toBeVisible();

    await page.getByRole('button', { name: 'افزودن اولین بخش' }).click();
    await page.getByRole('button', { name: /^متن کوتاه/ }).click();
    await page.getByRole('textbox', { name: 'متن پرسش' }).fill('نام شرکت');
    await page.getByRole('button', { name: 'افزودن پرسش' }).click();
    await page.getByRole('button', { name: /^معیار امتیازی/ }).click();
    await page.getByRole('textbox', { name: 'معیار', exact: true }).fill('کیفیت رزومه');
    await page.getByRole('textbox', { name: 'وزن', exact: true }).fill('۳');
    await page.getByRole('button', { name: 'افزودن پرسش' }).click();
    await page.getByRole('button', { name: /^معیار امتیازی/ }).click();
    await page.getByRole('textbox', { name: 'معیار', exact: true }).fill('سابقه‌ی صادرات');
    await saved(page);
    await expect(page.getByRole('list', { name: 'سهم معیارها' })).toContainText('۷۵٪');

    // An empty question label stops autosave and says why.
    await page.getByRole('textbox', { name: 'معیار', exact: true }).fill('');
    await expect(page.getByText('ذخیره نشد: ایرادها را برطرف کنید')).toBeVisible();
    await expect(page.getByText('عنوان پرسش را بنویسید.')).toBeVisible();
    await page.getByRole('textbox', { name: 'معیار', exact: true }).fill('سابقه‌ی صادرات');
    await saved(page);

    await page.reload();
    await expect(page.getByRole('button', { name: /سابقه‌ی صادرات/ })).toBeVisible();

    await page.getByRole('tab', { name: 'پیش‌نمایش' }).click();
    await page.getByRole('button', { name: 'بررسی پاسخ‌ها' }).click();
    await expect(page.getByText('۲ پرسش پاسخ درست ندارد')).toBeVisible();
    await page.getByRole('radiogroup', { name: 'کیفیت رزومه' }).getByRole('radio', { name: 'امتیاز ۵' }).click();
    await page.getByRole('radiogroup', { name: 'سابقه‌ی صادرات' }).getByRole('radio', { name: 'امتیاز ۱' }).click();
    await expect(page.getByLabel('بررسی پاسخ‌ها')).toContainText('۴');

    await page.getByRole('button', { name: 'انتشار نسخه‌ی ۱' }).click();
    await page.getByRole('dialog').getByLabel(/یادداشت این نسخه/).fill('نسخه‌ی آزمایشی');
    await page.getByRole('dialog').getByRole('button', { name: 'انتشار' }).click();
    await expect(page.getByText('نسخه‌ی ۱ منتشر شد')).toBeVisible();
    await expect(page.getByRole('button', { name: 'انتشار نسخه‌ی ۲' })).toBeDisabled();
    await page.getByRole('tab', { name: /نسخه‌ها/ }).click();
    await page.getByRole('link', { name: /نسخه‌ی ۱/ }).click();
    await expect(page.getByText('این نسخه ثابت است')).toBeVisible();
    await expect(page.getByText('یادداشت: نسخه‌ی آزمایشی')).toBeVisible();
  });

  test('archived templates are read-only until restored', async ({ page }) => {
    await signIn(page, ACCOUNTS.superAdmin);
    const t = await makeTemplate(page, `[آزمایشی] بایگانی ${tag()}`);
    await page.goto(`/admin/reports/templates/${t.id}?tab=settings`);
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'بایگانی قالب' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'بایگانی' }).click();
    await expect(page.getByText('این قالب بایگانی شده است')).toBeVisible();
    await page.getByRole('tab', { name: 'ساخت فرم' }).click();
    await expect(page.getByRole('button', { name: 'افزودن پرسش' })).toHaveCount(0);
    await page.getByRole('tab', { name: 'تنظیمات' }).click();
    await page.getByRole('button', { name: 'بازگردانی قالب' }).click();
    await expect(page.getByText('این قالب بایگانی شده است')).toHaveCount(0);
  });
});

test('screenshots', async ({ page }) => {
  test.setTimeout(240_000);
  await signIn(page, ACCOUNTS.superAdmin);
  const full = await makeTemplate(page, '[آزمایشی] فرم ارزیابی مصاحبه‌ی پذیرش', { publish: true, editAfter: true });
  await makeTemplate(page, '[آزمایشی] فرم ارزیابی رزومه', { publish: true });
  const empty = await apiCall<Detail>(page.request, 'post', '/admin/templates', { name: '[آزمایشی] گزارش ماهانه‌ی شرکت', purpose: 'company_report', description: '' });
  const openFirstScore = async (p: Page) => {
    await p.getByRole('button', { name: /آمادگی محصول برای صادرات/ }).click();
  };
  const fillPreview = async (p: Page) => {
    await p.getByRole('tab', { name: 'پیش‌نمایش' }).click();
    for (const [name, v] of [['[آزمایشی] آمادگی محصول برای صادرات', '۴'], ['[آزمایشی] شناخت بازار هدف', '۳'], ['[آزمایشی] توان تیم', '۵']] as const) {
      await p.getByRole('radiogroup', { name }).getByRole('radio', { name: `امتیاز ${v}` }).click();
    }
    await p.mouse.move(0, 0);
    await p.waitForTimeout(300);
  };
  const shots: { name: string; url: string; all?: boolean; before?: (p: Page) => Promise<void>; viewport?: boolean }[] = [
    { name: 'reports', url: '/admin/reports' },
    { name: 'templates', url: '/admin/reports/templates', all: true },
    { name: 'builder', url: `/admin/reports/templates/${full.id}`, all: true, before: openFirstScore },
    { name: 'preview', url: `/admin/reports/templates/${full.id}`, all: true, before: fillPreview },
    { name: 'versions', url: `/admin/reports/templates/${full.id}?tab=versions`, all: true },
    { name: 'settings', url: `/admin/reports/templates/${full.id}?tab=settings` },
    { name: 'version', url: `/admin/reports/templates/${full.id}/versions/1` },
    { name: 'builder-empty', url: `/admin/reports/templates/${empty.id}` },
    { name: 'template-new', url: '/admin/reports/templates/new' },
    {
      name: 'palette',
      url: `/admin/reports/templates/${full.id}`,
      before: async (p) => {
        await p.getByRole('button', { name: 'افزودن پرسش' }).first().click();
      },
    },
    {
      name: 'publish-dialog',
      url: `/admin/reports/templates/${full.id}`,
      viewport: true,
      before: async (p) => {
        await p.getByRole('button', { name: 'انتشار نسخه‌ی ۲' }).click();
        await expect(p.getByRole('dialog')).toBeVisible();
      },
    },
  ];
  for (const theme of ['light', 'dark'] as const) {
    await page.request.patch('/api/me/preferences', { data: { theme }, headers: ORIGIN });
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const s of shots) {
        if (!s.all && !(vp.name === 'desktop' && theme === 'light')) continue;
        await page.goto(s.url);
        await page.waitForLoadState('networkidle');
        if (s.before) await s.before(page);
        // Sticky header and sidebar would be painted mid-page if a click scrolled the window.
        if (!s.viewport) await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: `${OUT}/${s.name}--${vp.name}-${theme}.jpg`, fullPage: !s.viewport, type: 'jpeg', quality: 80 });
      }
    }
  }
  // Mobile states: palette, an invalid question, an empty search.
  await page.request.patch('/api/me/preferences', { data: { theme: 'light' }, headers: ORIGIN });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/admin/reports/templates/${full.id}`);
  await page.getByRole('button', { name: 'افزودن پرسش' }).first().click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${OUT}/palette--mobile-light.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
  await page.goto('/admin/reports/templates?q=zzzz');
  await expect(page.getByText('قالبی با این مشخصات پیدا نشد')).toBeVisible();
  await page.screenshot({ path: `${OUT}/templates-empty--mobile-light.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
});
