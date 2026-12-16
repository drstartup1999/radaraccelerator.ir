import path from 'node:path';
import { test } from '@playwright/test';

/** Checkpoint 1.1: each visual direction × page × viewport × theme → docs/reviews/1.1/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/1.1');
const DIRECTIONS = ['calm', 'geometric', 'formal'];
const PAGES = ['home', 'dashboard'];
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

for (const d of DIRECTIONS) {
  test(d, async ({ page }) => {
    for (const p of PAGES) {
      for (const theme of ['light', 'dark']) {
        for (const vp of VIEWPORTS) {
          await page.setViewportSize({ width: vp.width, height: vp.height });
          await page.goto(`/review/directions/${d}/${p}${theme === 'dark' ? '?theme=dark' : ''}`);
          await page.evaluate(() => document.fonts.ready);
          await page.screenshot({ path: path.join(OUT, `${d}-${p}--${vp.name}-${theme}.jpg`), type: 'jpeg', quality: 82, fullPage: true });
        }
      }
    }
  });
}
