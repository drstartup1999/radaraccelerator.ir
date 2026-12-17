import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS, signIn } from './helpers';

/** Checkpoint 3.1: Admin › Users & Access flows, then review screenshots → docs/reviews/3.1/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/3.1');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];
const fresh = () => `0902${String(Math.floor(Math.random() * 1e7)).padStart(7, '0')}`;

async function openUser(page: Page, name: string) {
  await page.goto('/admin/users');
  await page.getByLabel('جست‌وجوی کاربر').fill(name);
  await expect(page.getByRole('table', { name: 'کاربران' }).getByRole('link', { name })).toBeVisible();
  await page.getByRole('table', { name: 'کاربران' }).getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

test.describe('users & access', () => {
  test('search and filters narrow the list and stay in the URL', async ({ page }) => {
    await signIn(page, ACCOUNTS.superAdmin);
    await page.goto('/admin/users');
    await page.getByLabel('نقش').selectOption('coach');
    await expect(page).toHaveURL(/role=coach/);
    const rows = page.getByRole('table', { name: 'کاربران' }).locator('tbody tr');
    await expect(rows.first()).toContainText('کوچ');
    await page.getByLabel('جست‌وجوی کاربر').fill('هیچ‌کس با این نام');
    await expect(page.getByText('کاربری با این مشخصات پیدا نشد')).toBeVisible();
    await page.getByRole('link', { name: 'پاک کردن فیلترها' }).click();
    await expect(page).toHaveURL(/\/admin\/users$/);
  });

  test('a finance admin shows its profile and effective permissions', async ({ page }) => {
    await signIn(page, ACCOUNTS.superAdmin);
    await openUser(page, 'مدیر مالی آزمایشی');
    await expect(page.getByRole('img', { name: 'مالی و پرداخت‌ها: مدیریت: دارد' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'کاربران و دسترسی‌ها: دیدن: ندارد' })).toBeVisible();
    await expect(page.getByRole('checkbox', { name: 'مدیر مالی' })).toBeChecked();
  });

  test('create a coach, then deactivate it after confirming', async ({ page }) => {
    await signIn(page, ACCOUNTS.userManager);
    await page.goto('/admin/users/new');
    await page.getByRole('button', { name: 'ساخت حساب' }).click();
    await expect(page.locator('#fullName-error')).toBeVisible();
    await expect(page.locator('#roles-error')).toContainText('دست‌کم یک نقش');
    await expect(page.getByRole('checkbox', { name: /^مدیر کل/ })).toBeDisabled();
    await page.getByLabel('نام و نام خانوادگی').fill('کوچ ساخته‌شده در تست');
    await page.getByLabel('شماره‌ی موبایل').fill(fresh());
    await page.getByRole('checkbox', { name: /^کوچ/ }).check({ force: true });
    await page.getByRole('button', { name: 'ساخت حساب' }).click();
    await expect(page.getByText('حساب ساخته شد')).toBeVisible();
    await page.getByRole('button', { name: 'غیرفعال کردن' }).click();
    await expect(page.getByRole('dialog')).toContainText('از همه‌ی دستگاه‌ها خارج می‌شود');
    await page.getByRole('dialog').getByRole('button', { name: 'غیرفعال کردن' }).click();
    await expect(page.getByText('وضعیت فعلی: غیرفعال')).toBeVisible();
    await expect(page.getByText('تغییر وضعیت حساب').first()).toBeVisible();
  });

  test('a user manager sees admins read-only and cannot edit profiles', async ({ page }) => {
    await signIn(page, ACCOUNTS.userManager);
    await openUser(page, 'مدیر مالی آزمایشی');
    await expect(page.getByText('برای تغییر وضعیت این حساب مجوز ندارید.')).toBeVisible();
    await expect(page.getByLabel('نام و نام خانوادگی')).toBeDisabled();
    await page.goto('/admin/users/profiles');
    await expect(page.getByRole('link', { name: 'پروفایل جدید' })).toHaveCount(0);
    await page.goto('/admin/users/profiles/new');
    await expect(page.getByLabel('نام پروفایل')).toHaveCount(0);
  });

  test('your own account is protected', async ({ page }) => {
    await signIn(page, ACCOUNTS.superAdmin);
    await openUser(page, 'مدیر ارشد آزمایشی');
    await expect(page.getByText('حساب شما')).toBeVisible();
    await expect(page.getByText('وضعیت حساب خودتان را نمی‌توانید تغییر دهید.')).toBeVisible();
  });

  test('a finance admin has no users section', async ({ page }) => {
    await signIn(page, ACCOUNTS.financeAdmin);
    await page.goto('/admin/users');
    await expect(page.getByLabel('جست‌وجوی کاربر')).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'منوی اصلی' }).getByRole('link', { name: 'کاربران و دسترسی‌ها' })).toHaveCount(0);
  });

  test('create a permission profile from the matrix', async ({ page }) => {
    await signIn(page, ACCOUNTS.superAdmin);
    await page.goto('/admin/users/profiles/new');
    await page.getByLabel('نام پروفایل').fill(`پشتیبانی تست ${Date.now()}`);
    await page.getByRole('checkbox', { name: 'پشتیبانی و ارتباطات: مدیریت' }).check({ force: true });
    await expect(page.getByRole('checkbox', { name: 'پشتیبانی و ارتباطات: دیدن' })).toBeChecked();
    await page.getByRole('button', { name: 'ساخت پروفایل' }).click();
    await expect(page.getByText('پروفایل ذخیره شد')).toBeVisible();
  });
});

// ── Review screenshots ──────────────────────────────────────────────────────────
async function shoot(page: Page, name: string, fullPage = true) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, `${name} has horizontal overflow`).toBeLessThanOrEqual(0);
  await page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 80, fullPage });
}

async function idOf(page: Page, name: string) {
  await page.goto(`/admin/users?q=${encodeURIComponent(name)}`);
  const href = await page.getByRole('table', { name: 'کاربران' }).getByRole('link', { name }).getAttribute('href');
  return href!;
}

test('screenshots', async ({ page }) => {
  test.setTimeout(240_000);
  await signIn(page, ACCOUNTS.superAdmin);
  const finance = await idOf(page, 'مدیر مالی آزمایشی');
  const coach = await idOf(page, 'کوچ آزمایشی');
  const profileHref = await (async () => {
    await page.goto('/admin/users/profiles');
    return (await page.getByRole('link', { name: /مدیر مالی/ }).first().getAttribute('href'))!;
  })();
  const PAGES = [
    { id: 'users', url: '/admin/users' },
    { id: 'user-admin', url: finance },
    { id: 'user-coach', url: coach },
    { id: 'profiles', url: '/admin/users/profiles' },
    { id: 'profile-edit', url: profileHref },
    { id: 'user-new', url: '/admin/users/new' },
  ];
  for (const theme of ['light', 'dark']) {
    await page.request.patch('/api/me/preferences', { data: { theme } });
    for (const pg of PAGES) {
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(pg.url);
        await page.locator('main h1').waitFor();
        await shoot(page, `${pg.id}--${vp.name}-${theme}`);
      }
    }
  }
  await page.request.patch('/api/me/preferences', { data: { theme: 'light' } });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(coach);
  await page.getByRole('button', { name: 'غیرفعال کردن' }).click();
  await page.getByRole('dialog').waitFor();
  await shoot(page, 'status-dialog--desktop-light', false);
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/admin/users?q=nobody-here');
  await page.getByText('کاربری با این مشخصات پیدا نشد').waitFor();
  await shoot(page, 'users-empty--mobile-light');
  await page.goto('/admin/users/new');
  await page.getByRole('button', { name: 'ساخت حساب' }).click();
  await page.locator('#fullName-error').waitFor();
  await shoot(page, 'user-new-errors--mobile-light');
  await page.request.patch('/api/me/preferences', { data: { theme: 'system' } });
});
