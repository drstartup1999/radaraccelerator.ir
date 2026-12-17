import path from 'node:path';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { ACCOUNTS, signIn } from './helpers';

/** Checkpoint 3.4: admission stages in the program builder, Admin › Companies and coach tags; then screenshots → docs/reviews/3.4/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/3.4');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];
const PROGRAM_ID = '00000000-0000-4000-8000-000000000001';
const ORIGIN = { origin: 'http://localhost:3000' };
const tag = () => Math.random().toString(36).slice(2, 7);
const fid = () => `${tag()}${tag()}`;
const APPLICANT = 'شرکت آزمایشی ب (متقاضی)';
const ACCEPTED = 'شرکت آزمایشی ج (پذیرفته‌شده)';
const REGISTERED = 'شرکت آزمایشی الف (ثبت‌نام‌شده)';

type Detail = { id: string; updatedAt: string };

async function apiCall<T>(req: APIRequestContext, method: 'post' | 'put', url: string, data: unknown): Promise<T> {
  const res = await req[method](`/api${url}`, { data, headers: ORIGIN });
  expect(res.status(), `${method} ${url}: ${await res.text()}`).toBeLessThan(300);
  return (await res.json()) as T;
}

/** A published form for one admission stage, with placeholder wording and a 1–5 scale. */
async function makeForm(page: Page, name: string, purpose: string, scored = true) {
  const req = page.request;
  let t = await apiCall<Detail>(req, 'post', '/admin/templates', { name, purpose, description: '[جای‌گذار] فرم آزمایشی؛ معیارهای واقعی را تیم پذیرش تعیین می‌کند.' });
  const fields = scored
    ? [
        { id: fid(), type: 'score', label: '[آزمایشی] معیار اول', required: true, weight: 2 },
        { id: fid(), type: 'score', label: '[آزمایشی] معیار دوم', required: true, weight: 1 },
        { id: fid(), type: 'long_text', label: 'یادداشت', required: false },
      ]
    : [
        { id: fid(), type: 'short_text', label: 'نام شرکت', required: true },
        { id: fid(), type: 'long_text', label: '[آزمایشی] محصول صادراتی را معرفی کنید', required: true },
      ];
  const definition = { scoring: { min: 1, max: 5 }, sections: [{ id: fid(), title: 'فرم', description: '', fields }] };
  t = await apiCall<Detail>(req, 'put', `/admin/templates/${t.id}/draft`, { definition, expectedUpdatedAt: t.updatedAt });
  await apiCall<Detail>(req, 'post', `/admin/templates/${t.id}/versions`, { note: 'نسخه‌ی آزمایشی.', expectedUpdatedAt: t.updatedAt });
  return name;
}

/** A draft program with dates, capacity and staff, through the API. */
async function makeProgram(page: Page, title: string) {
  const req = page.request;
  let p = await apiCall<Detail>(req, 'post', '/admin/programs', { title, slug: `adm-${tag()}`, summary: '[جای‌گذار] خلاصه‌ی آزمایشی.', description: '[جای‌گذار] توضیح آزمایشی برنامه.', eligibility: ['[آزمایشی] شرط نمونه'] });
  p = await apiCall<Detail>(req, 'put', `/admin/programs/${p.id}/schedule`, { startsOn: '2027-04-21', endsOn: '2027-10-22', applyFrom: '2027-03-21', applyUntil: '2027-04-09', expectedUpdatedAt: p.updatedAt });
  p = await apiCall<Detail>(req, 'put', `/admin/programs/${p.id}/capacity`, { capacity: '25', priceKind: 'free', priceToman: '', expectedUpdatedAt: p.updatedAt });
  const candidates = (await (await req.get('/api/admin/programs/staff-candidates')).json()) as { id: string; fullName: string }[];
  const pick = (name: string, role: string) => ({ userId: candidates.find((c) => c.fullName === name)!.id, role });
  p = await apiCall<Detail>(req, 'put', `/admin/programs/${p.id}/staff`, {
    staff: [pick('مدیر ارشد آزمایشی', 'admin'), pick('کوچ آزمایشی', 'coach'), pick('منتور آزمایشی', 'mentor'), pick('عضو آزمایشی شورای راهبردی', 'council')],
    expectedUpdatedAt: p.updatedAt,
  });
  return p;
}

const opt = (name: string) => ({ label: `${name}، نسخه‌ی ۱` });

async function forms(page: Page) {
  const t = tag();
  return {
    application: await makeForm(page, `[آزمایشی] فرم درخواست ${t}`, 'application', false),
    cv: await makeForm(page, `[آزمایشی] بررسی رزومه ${t}`, 'cv_review'),
    interview: await makeForm(page, `[آزمایشی] مصاحبه‌ی اولیه ${t}`, 'interview'),
    council: await makeForm(page, `[آزمایشی] مصاحبه‌ی شورا ${t}`, 'council'),
  };
}

test.describe('admission stages', () => {
  test('configure stages, forms and thresholds; the review step shows them', async ({ page }) => {
    test.setTimeout(90_000);
    await signIn(page, ACCOUNTS.superAdmin);
    const f = await forms(page);
    const p = await makeProgram(page, `[آزمایشی] برنامه‌ی پذیرش ${tag()}`);
    await page.goto(`/admin/programs/${p.id}/setup?step=admission`);
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { name: 'مراحل پذیرش', exact: true })).toBeVisible();
    await expect(page.getByText('برای «فرم درخواست» فرم انتخاب نشده است.').first()).toBeVisible();

    await page.locator('#stage-application-form').selectOption(opt(f.application));
    await page.locator('#stage-cv_review-form').selectOption(opt(f.cv));
    await page.locator('#stage-initial_interview-form').selectOption(opt(f.interview));
    await page.locator('#stage-initial_interview-pass').fill('۳٫۵');
    // Language: turn on, then off again; the switch is named by the stage title.
    await page.getByRole('switch', { name: 'ارزیابی زبان' }).check();
    await expect(page.locator('#stage-language-form')).toBeVisible();
    await page.getByRole('switch', { name: 'ارزیابی زبان' }).uncheck();
    await page.locator('#stage-council-form').selectOption(opt(f.council));
    await page.locator('#stage-council-accept').fill('9');
    await page.locator('#stage-council-conditional').fill('3');
    await page.getByRole('button', { name: /ذخیره و ادامه/ }).click();
    await expect(page.getByText('چند مورد را باید درست کنید')).toBeVisible();
    await expect(page.getByText('آستانه باید بین ۱ و ۵ باشد (مقیاس فرم).')).toBeVisible();
    await page.locator('#stage-council-accept').fill('۴');
    await expect(page.getByText('مشروط: ۳ تا کمتر از ۴')).toBeVisible();
    await page.getByRole('button', { name: /ذخیره و ادامه/ }).click();

    await expect(page.getByRole('heading', { name: 'بازبینی و انتشار' })).toBeVisible();
    await expect(page.getByText('مراحل پذیرش و فرم‌های ارزیابی تعیین شده‌اند')).toBeVisible();
    await expect(page.getByText(`${f.council} (نسخه‌ی ۱) · اعضای شورای راهبردی`)).toBeVisible();

    // A second admin saving from the old page gets a clear conflict, not a silent overwrite.
    const now = (await (await page.request.get(`/api/admin/programs/${p.id}/admission`)).json()) as { stages: Record<string, unknown>[] };
    const stages = now.stages.map(({ kind, enabled, formVersionId, evaluatorRole, passScore, acceptScore, conditionalScore }) => ({ kind, enabled, formVersionId, evaluatorRole, passScore, acceptScore, conditionalScore }));
    const stale = await page.request.put(`/api/admin/programs/${p.id}/admission`, { headers: ORIGIN, data: { stages, expectedVersion: '' } });
    expect(stale.status()).toBe(409);
  });

  test('a finance admin cannot read or change admission stages', async ({ page }) => {
    await signIn(page, ACCOUNTS.financeAdmin);
    const res = await page.request.get(`/api/admin/programs/${PROGRAM_ID}/admission`);
    expect(res.status()).toBe(403);
  });
});

test.describe('companies & coach tags', () => {
  test('list, filter and open a company', async ({ page }) => {
    await signIn(page, ACCOUNTS.superAdmin);
    await page.goto('/admin/companies');
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { level: 1, name: 'شرکت‌ها' })).toBeVisible();
    const table = page.getByRole('table', { name: 'شرکت‌ها' });
    // Only companies in the seeded program.
    await page.getByLabel('برنامه').selectOption({ label: '[آزمایشی] برنامه‌ی شتاب‌دهی نمونه' });
    await expect(page).toHaveURL(new RegExp(`program=${PROGRAM_ID}`));
    await expect(table.getByRole('link', { name: APPLICANT })).toBeVisible();
    await expect(table.getByRole('link', { name: /شرکت تست ثبت‌نام/ })).toHaveCount(0);
    await page.getByLabel('جست‌وجوی شرکت').fill('پذیرفته');
    await expect(page).toHaveURL(/q=/);
    await expect(table.getByRole('link', { name: ACCEPTED })).toBeVisible();
    await expect(table.getByRole('link', { name: APPLICANT })).toHaveCount(0);
    await page.getByLabel('جست‌وجوی شرکت').fill('هیچ شرکتی با این نام');
    await expect(page.getByText('شرکتی با این مشخصات پیدا نشد')).toBeVisible();
  });

  test('tag a coach to a team, keep the history, and refuse a registered company', async ({ page }) => {
    await signIn(page, ACCOUNTS.superAdmin);
    await page.goto('/admin/companies?q=آزمایشی');
    await page.getByRole('table', { name: 'شرکت‌ها' }).getByRole('link', { name: APPLICANT }).click();
    await expect(page.getByRole('heading', { level: 1, name: APPLICANT })).toBeVisible();
    await page.waitForLoadState('networkidle');
    const coaches = page.getByRole('heading', { name: 'کوچ‌های تیم' }).locator('..').locator('..');
    // Start from no tags.
    const change = coaches.getByRole('button', { name: /تغییر|تگ کردن کوچ/ });
    await change.click();
    const dialog = page.getByRole('dialog');
    for (const box of await dialog.getByRole('checkbox').all()) if (await box.isChecked()) await box.uncheck();
    if (await dialog.getByRole('button', { name: 'ذخیره' }).isEnabled()) {
      await dialog.getByRole('button', { name: 'ذخیره' }).click();
      await expect(dialog).toBeHidden();
    } else await dialog.getByRole('button', { name: 'انصراف' }).click();

    await coaches.getByRole('button', { name: 'تگ کردن کوچ' }).click();
    await dialog.getByRole('checkbox', { name: 'کوچ آزمایشی', exact: true }).check();
    await dialog.getByRole('button', { name: 'ذخیره' }).click();
    await expect(dialog).toBeHidden();
    await expect(coaches.getByRole('listitem').filter({ hasText: 'کوچ آزمایشی' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'سابقه‌ی کوچ‌ها' }).getByText('فعلی').first()).toBeVisible();

    // Untag: the coach leaves the team, the history stays.
    await coaches.getByRole('button', { name: 'تغییر' }).click();
    await dialog.getByRole('checkbox', { name: 'کوچ آزمایشی', exact: true }).uncheck();
    await dialog.getByRole('button', { name: 'ذخیره' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('هنوز کوچی به این تیم تگ نشده است.')).toBeVisible();
    await expect(page.getByRole('region', { name: 'سابقه‌ی کوچ‌ها' }).getByText('کوچ آزمایشی').first()).toBeVisible();

    await page.goto('/admin/companies?q=آزمایشی');
    await page.getByRole('table', { name: 'شرکت‌ها' }).getByRole('link', { name: REGISTERED }).click();
    await expect(page.getByText('کوچ فقط به شرکت متقاضی یا شرکت‌کننده‌ی فعال تگ می‌شود.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'تگ کردن کوچ' })).toHaveCount(0);
  });

  test('a finance admin has no companies section', async ({ page }) => {
    await signIn(page, ACCOUNTS.financeAdmin);
    const res = await page.request.get('/api/admin/companies');
    expect(res.status()).toBe(403);
  });
});

test('screenshots', async ({ page }) => {
  test.setTimeout(300_000);
  await signIn(page, ACCOUNTS.superAdmin);
  const f = await forms(page);
  const full = await makeProgram(page, '[آزمایشی] شتاب‌دهی صادرات بهار ۱۴۰۶');
  const empty = await makeProgram(page, '[آزمایشی] برنامه‌ی بدون مراحل');
  const setup = (await (await page.request.get(`/api/admin/programs/${full.id}/admission`)).json()) as { version: string; choices: { name: string; latest: { versionId: string } }[]; stages: { kind: string; enabled: boolean; evaluatorRole: string | null }[] };
  const v = (name: string) => setup.choices.find((c) => c.name === name)!.latest.versionId;
  const formOf: Record<string, string> = { application: v(f.application), cv_review: v(f.cv), initial_interview: v(f.interview), council: v(f.council) };
  await apiCall(page.request, 'put', `/admin/programs/${full.id}/admission`, {
    expectedVersion: setup.version,
    stages: setup.stages.map((s) => ({
      kind: s.kind,
      enabled: s.enabled,
      formVersionId: s.enabled ? (formOf[s.kind] ?? null) : null,
      evaluatorRole: s.evaluatorRole,
      passScore: s.kind === 'initial_interview' ? 3 : null,
      acceptScore: s.kind === 'council' ? 4 : null,
      conditionalScore: s.kind === 'council' ? 3 : null,
    })),
  });
  const list = (await (await page.request.get('/api/admin/companies?q=%D8%A2%D8%B2%D9%85%D8%A7%DB%8C%D8%B4%DB%8C')).json()) as { items: { id: string; name: string }[] };
  const accepted = list.items.find((c) => c.name === ACCEPTED)!;
  const applicant = list.items.find((c) => c.name === APPLICANT)!;
  const shots: { name: string; url: string; all?: boolean; before?: (p: Page) => Promise<void> }[] = [
    { name: 'setup-admission', url: `/admin/programs/${full.id}/setup?step=admission`, all: true },
    { name: 'setup-admission-new', url: `/admin/programs/${empty.id}/setup?step=admission` },
    { name: 'setup-review', url: `/admin/programs/${full.id}/setup?step=review` },
    { name: 'companies', url: '/admin/companies', all: true },
    { name: 'company', url: `/admin/companies/${accepted.id}`, all: true },
    { name: 'company-applicant', url: `/admin/companies/${applicant.id}` },
    {
      name: 'coach-dialog',
      url: `/admin/companies/${accepted.id}`,
      before: async (p) => {
        await p.getByRole('button', { name: /تغییر|تگ کردن کوچ/ }).first().click();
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
        await page.screenshot({ path: `${OUT}/${s.name}--${vp.name}-${theme}.jpg`, fullPage: !s.before, type: 'jpeg', quality: 80 });
      }
    }
  }
  await page.request.patch('/api/me/preferences', { data: { theme: 'light' }, headers: ORIGIN });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/admin/programs/${full.id}/setup?step=admission`);
  await page.waitForLoadState('networkidle');
  await page.locator('#stage-council-accept').fill('9');
  await page.getByRole('button', { name: /ذخیره و ادامه/ }).click();
  await expect(page.getByText('چند مورد را باید درست کنید')).toBeVisible();
  await page.locator('#stage-council-accept').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/setup-admission-error--mobile-light.jpg`, type: 'jpeg', quality: 80 });
  await page.goto('/admin/companies?q=zzzz');
  await expect(page.getByText('شرکتی با این مشخصات پیدا نشد')).toBeVisible();
  await page.screenshot({ path: `${OUT}/companies-empty--mobile-light.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
});
