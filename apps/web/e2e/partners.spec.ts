import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './helpers';
import { accepted, post } from './calendar-helpers';
import { ORIGIN, submittedCompany } from './company-helpers';
import { PROGRAM, roles, staff } from './admission-helpers';

/** Checkpoint 6.4b: partner directory, partner profiles, introduction requests → docs/reviews/6.4b/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/6.4b');
const LOGO = readFileSync(path.resolve(import.meta.dirname, 'fixtures/partner-logo.png'));
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

type Cat = { id: string; name: string };
type Partner = { id: string; version: number };

async function categories(admin: Page) {
  const v = (await (await admin.request.get('/api/admin/partners', { headers: ORIGIN })).json()) as { categories: Cat[] };
  return (name: string) => v.categories.find((c) => c.name.includes(name))!.id;
}

/** Test partners, all marked [آزمایشی]; earlier runs' test partners are archived first. */
async function seed(admin: Page) {
  const old = (await (await admin.request.get('/api/admin/partners', { headers: ORIGIN })).json()) as { partners: { id: string; name: string; status: string }[] };
  for (const p of old.partners.filter((x) => x.name.startsWith('[آزمایشی]') && x.status !== 'archived')) {
    const d = (await (await admin.request.get(`/api/admin/partners/${p.id}`, { headers: ORIGIN })).json()) as Record<string, string> & { categories: Cat[]; countries: string[]; programIds: string[]; version: number };
    const body = { name: d.name, summary: d.summary, services: d.services, categoryIds: d.categories.map((c) => c.id), countries: d.countries, phone: d.phone, email: d.email, website: d.website, contactPerson: d.contactPerson, channels: d.channels, benefits: d.benefitsText, programIds: d.programIds, status: 'archived', version: d.version };
    const res = await admin.request.put(`/api/admin/partners/${p.id}`, { data: body, headers: ORIGIN });
    expect(res.status(), await res.text()).toBe(200);
  }
  const cat = await categories(admin);
  const make = async (data: object, logo = false) => {
    const p = await post(admin, '/api/admin/partners', data) as unknown as Partner;
    if (logo) expect((await admin.request.post(`/api/admin/partners/${p.id}/logo?name=logo.png`, { data: LOGO, headers: { ...ORIGIN, 'content-type': 'application/octet-stream' } })).status()).toBe(200);
    return p;
  };
  const ship = await make({
    name: '[آزمایشی] شرکت حمل‌ونقل بین‌المللی نمونه',
    summary: '[آزمایشی] حمل دریایی و هوایی محموله‌های صادراتی به کشورهای حاشیه‌ی خلیج فارس و آسیای میانه.',
    categoryIds: [cat('لجستیک'), cat('ترخیص')],
    services: '[آزمایشی] حمل دریایی کانتینری (FCL و LCL)\nحمل هوایی محموله‌های کوچک\nبیمه‌ی باربری و پیگیری محموله\nترخیص در مقصد با همکاران محلی',
    countries: ['امارات', 'عمان', 'قطر', 'ازبکستان'],
    contactPerson: '[آزمایشی] واحد فروش',
    phone: '031-00000000',
    email: 'sales@example.com',
    website: 'https://example.com',
    benefits: '[آزمایشی] نمونه‌ی متن شرایط ویژه؛ شرایط واقعی را مدیر وارد می‌کند.',
    programIds: [PROGRAM],
    status: 'published',
  }, true);
  await make({ name: '[آزمایشی] بانک نمونه‌ی خدمات ارزی', summary: '[آزمایشی] گشایش اعتبار اسنادی و حواله‌ی ارزی برای صادرکنندگان.', categoryIds: [cat('بانک'), cat('پرداخت')], services: '[آزمایشی] اعتبار اسنادی صادراتی، ضمانت‌نامه، حواله و رفع تعهد ارزی.', countries: ['ترکیه', 'امارات'], phone: '031-00000001', status: 'published' });
  await make({ name: '[آزمایشی] مؤسسه‌ی بازرسی و گواهی نمونه', summary: '[آزمایشی] بازرسی پیش از حمل و صدور گواهی‌های کیفیت برای بازارهای هدف.', categoryIds: [cat('بازرسی')], services: '[آزمایشی] بازرسی پیش از حمل، آزمون آزمایشگاهی، گواهی مبدأ و حلال.', countries: ['عراق', 'روسیه'], website: 'https://example.org', status: 'published' }, true);
  await make({ name: '[آزمایشی] بیمه‌ی پیش‌نویس', summary: '[آزمایشی] هنوز منتشر نشده است و شرکت آن را نمی‌بیند.', categoryIds: [cat('بیمه')], services: '[آزمایشی] بیمه‌ی اعتبار صادراتی.', status: 'draft' });
  return { ship };
}

test.describe('partners', () => {
  test('a company finds a partner, asks for an introduction and follows the team’s answer', async ({ browser }) => {
    test.setTimeout(300_000);
    const admin = await staff(browser, ACCOUNTS.superAdmin);
    const r = await roles(browser);
    await seed(admin);
    const { company } = await accepted(browser, r, admin, '[آزمایشی] شرکت شرکا');

    // Admin publishes a partner through the form.
    await admin.goto('/admin/companies/partners/new');
    await admin.getByLabel('نام سازمان').fill('[آزمایشی] دفتر حقوقی تجارت نمونه');
    await admin.getByLabel('معرفی کوتاه').fill('[آزمایشی] مشاوره‌ی قرارداد صادراتی و حل اختلاف تجاری.');
    await admin.getByRole('checkbox', { name: 'مشاوره‌ی حقوقی و تجارت بین‌الملل' }).check();
    await admin.getByLabel('شرح خدمات').fill('[آزمایشی] تنظیم قرارداد نمایندگی، داوری و ثبت علامت تجاری در خارج.');
    await admin.getByLabel('وضعیت').selectOption('published');
    await admin.getByRole('button', { name: 'ساختن شریک' }).click();
    await expect(admin.getByText('برای انتشار دست‌کم یک راه تماس').first()).toBeVisible();
    await admin.getByLabel('ایمیل').fill('legal@example.com');
    await admin.getByRole('button', { name: 'ساختن شریک' }).click();
    await expect(admin.getByRole('heading', { name: '[آزمایشی] دفتر حقوقی تجارت نمونه', level: 1 })).toBeVisible();

    // Company: search and filter, the draft stays hidden, then ask for an introduction.
    await company.goto('/workspace/communication/partners');
    await expect(company.getByRole('heading', { name: '[آزمایشی] دفتر حقوقی تجارت نمونه' })).toBeVisible();
    await expect(company.getByText('[آزمایشی] بیمه‌ی پیش‌نویس')).toHaveCount(0);
    await company.getByLabel('کشور یا منطقه').selectOption('عمان');
    await company.getByRole('button', { name: 'جست‌وجو' }).click();
    await expect(company.getByRole('heading', { name: '[آزمایشی] شرکت حمل‌ونقل بین‌المللی نمونه' })).toBeVisible();
    await expect(company.getByRole('heading', { name: '[آزمایشی] بانک نمونه‌ی خدمات ارزی' })).toHaveCount(0);
    await company.getByRole('link', { name: 'مشاهده و درخواست معرفی' }).first().click();
    await expect(company.getByRole('heading', { name: 'راه‌های تماس' })).toBeVisible();
    await company.getByLabel('شرح نیاز').fill('[آزمایشی] محموله‌ی ۲ تنی زعفران به دبی در ماه آینده؛ حمل هوایی و ترخیص لازم داریم.');
    await company.getByRole('button', { name: 'ارسال درخواست' }).click();
    await expect(company.getByRole('heading', { name: /درخواست معرفی به/, level: 1 })).toBeVisible();
    const requestId = company.url().split('/').pop()!;

    // Admin coordinates; the internal note never reaches the company.
    await admin.goto(`/admin/companies/partners/requests/${requestId}`);
    await admin.getByLabel('پیام برای شرکت').fill('[آزمایشی] با واحد فروش شریک هماهنگ کردیم؛ تا دو روز کاری تماس می‌گیرند.');
    await admin.getByLabel('یادداشت داخلی').fill('[آزمایشی] یادداشت محرمانه‌ی تیم');
    await admin.getByRole('button', { name: 'ثبت پیگیری' }).click();
    await expect(admin.getByText('[آزمایشی] یادداشت محرمانه‌ی تیم')).toBeVisible();
    await company.reload();
    await expect(company.getByText('در حال هماهنگی').first()).toBeVisible();
    await expect(company.getByText('تیم شتاب‌دهنده').first()).toBeVisible();
    await expect(company.getByText('[آزمایشی] یادداشت محرمانه‌ی تیم')).toHaveCount(0);
  });
});

test('screenshots', async ({ browser }) => {
  test.setTimeout(900_000);
  const admin = await staff(browser, ACCOUNTS.superAdmin);
  const r = await roles(browser);
  const { ship } = await seed(admin);
  const { company } = await accepted(browser, r, admin, '[آزمایشی] شرکت تازه، زعفران نمونه');
  const applicant = (await submittedCompany(browser, '[آزمایشی] شرکت متقاضی شرکا', true))!;
  const req = await post(company, '/api/workspace/company/partners/requests', { partnerId: ship.id, kind: 'introduction', need: '[آزمایشی] محموله‌ی ۲ تنی زعفران به دبی در ماه آینده؛ حمل هوایی و ترخیص در مقصد لازم داریم.' });
  await post(admin, `/api/admin/partners/requests/${req.id}`, { status: 'in_progress', message: '[آزمایشی] با واحد فروش شریک هماهنگ کردیم؛ تا دو روز کاری تماس می‌گیرند.', note: '[آزمایشی] رابط شریک تا پنج‌شنبه در سفر است.', version: 1 }, 200);

  const shots: { name: string; page: Page; url: string; all?: boolean }[] = [
    { name: 'company-directory', page: company, url: '/workspace/communication/partners', all: true },
    { name: 'company-search-empty', page: company, url: `/workspace/communication/partners?q=${encodeURIComponent('هواپیما')}` },
    { name: 'company-partner', page: company, url: `/workspace/communication/partners/${ship.id}`, all: true },
    { name: 'company-request', page: company, url: `/workspace/communication/partners/requests/${req.id}` },
    { name: 'company-applicant', page: applicant, url: '/workspace/communication/partners' },
    { name: 'admin-partners', page: admin, url: '/admin/companies/partners', all: true },
    { name: 'admin-partner', page: admin, url: `/admin/companies/partners/${ship.id}` },
    { name: 'admin-new', page: admin, url: '/admin/companies/partners/new' },
    { name: 'admin-requests', page: admin, url: '/admin/companies/partners/requests' },
    { name: 'admin-request', page: admin, url: `/admin/companies/partners/requests/${req.id}`, all: true },
  ];
  const all = [company, applicant, admin];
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
