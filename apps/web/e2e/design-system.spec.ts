import path from 'node:path';
import { expect, test } from '@playwright/test';

/** Checkpoint 1.2: live design-system page × viewport × theme → docs/reviews/1.2/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/1.2');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

test('design system screenshots', async ({ page }) => {
  for (const theme of ['light', 'dark']) {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`/review/design-system${theme === 'dark' ? '?theme=dark' : ''}`);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: path.join(OUT, `design-system--${vp.name}-${theme}.jpg`), type: 'jpeg', quality: 82, fullPage: true });
    }
  }
});

test('interactive parts work', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/review/design-system');
  // Tabs: keyboard moves in reading direction (RTL: ArrowLeft = next).
  const first = page.getByRole('tab', { name: /باز/ }).first();
  await first.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('tab', { name: /در انتظار بازخورد/ })).toHaveAttribute('aria-selected', 'true');
  // Dialog opens, Esc closes.
  await page.getByRole('button', { name: 'باز کردن پنجره‌ی تأیید' }).click();
  await expect(page.getByRole('dialog', { name: 'ارسال گزارش ماهانه' })).toBeVisible();
  await page.screenshot({ path: path.join(OUT, 'design-system--dialog-light.jpg'), type: 'jpeg', quality: 82 });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  // Chart tooltip on hover.
  const chart = page.getByRole('img', { name: 'ساعت آموزش در ماه' });
  await chart.scrollIntoViewIfNeeded();
  const box = (await chart.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.85, box.y + box.height * 0.5);
  await expect(page.getByText('این دوره:').first()).toBeVisible();
  await page.screenshot({ path: path.join(OUT, 'design-system--chart-hover-light.jpg'), type: 'jpeg', quality: 82, clip: { x: box.x - 20, y: box.y - 60, width: box.width + 40, height: box.height + 120 } });
});
