import path from 'node:path';
import { expect, test } from '@playwright/test';

/** Checkpoint 2.2: programs list and details × viewport × theme → docs/reviews/2.2/. */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews/2.2');
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];
const PAGES = [
  { id: 'list', url: '/programs', ready: '#current-title' },
  { id: 'detail-open', url: '/programs/next-export-acceleration', ready: 'aside' },
  { id: 'detail-completed', url: '/programs/past-cohort', ready: 'aside' },
];

for (const pg of PAGES) {
  test(`screenshots ${pg.id}`, async ({ page, context }) => {
    for (const theme of ['light', 'dark']) {
      await context.addCookies([{ name: 'radar_theme', value: theme, url: process.env.WEB_URL ?? 'http://localhost:3000' }]);
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(pg.url);
        await page.locator(pg.ready).first().waitFor();
        await page.evaluate(() => document.fonts.ready);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${pg.id} ${vp.name} has horizontal overflow`).toBeLessThanOrEqual(0);
        await page.screenshot({ path: path.join(OUT, `${pg.id}--${vp.name}-${theme}.jpg`), type: 'jpeg', quality: 80, fullPage: true });
      }
    }
  });
}

test('screenshot: unknown program', async ({ page, context }) => {
  await context.addCookies([{ name: 'radar_theme', value: 'light', url: process.env.WEB_URL ?? 'http://localhost:3000' }]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/programs/no-such-program');
  await page.screenshot({ path: path.join(OUT, 'not-found--desktop-light.jpg'), type: 'jpeg', quality: 80 });
});
