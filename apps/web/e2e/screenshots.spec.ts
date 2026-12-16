import path from 'node:path';
import { test } from '@playwright/test';
import { ACCOUNTS, signIn } from './helpers';

/**
 * Review screenshots for a checkpoint: every key screen at desktop, tablet and mobile, light and dark.
 * Output: docs/reviews/<CHECKPOINT>/ (run with CHECKPOINT=0.2).
 */
const OUT = path.resolve(import.meta.dirname, '../../../docs/reviews', process.env.CHECKPOINT ?? 'latest');

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
] as const;
const THEMES = ['light', 'dark'] as const;

const SCREENS: { id: string; path: string; as?: keyof typeof ACCOUNTS }[] = [
  { id: '01-public-home', path: '/' },
  { id: '02-login', path: '/login' },
  { id: '03-company-l1-dashboard', path: '/workspace/dashboard', as: 'companyL1' },
  { id: '04-company-l1-learning-gated', path: '/workspace/program', as: 'companyL1' },
  { id: '05-company-l2-tasks-limited', path: '/workspace/tasks', as: 'companyL2' },
  { id: '06-company-l3-dashboard', path: '/workspace/dashboard', as: 'companyL3' },
  { id: '07-company-graduated-tasks-archived', path: '/workspace/tasks', as: 'companyGraduated' },
  { id: '08-coach-dashboard', path: '/coach', as: 'coach' },
  { id: '09-mentor-dashboard', path: '/mentor', as: 'mentor' },
  { id: '10-evaluator-dashboard', path: '/mentor', as: 'evaluator' },
  { id: '11-council-dashboard', path: '/council', as: 'council' },
  { id: '12-admin-dashboard', path: '/admin', as: 'superAdmin' },
  { id: '13-finance-admin-dashboard', path: '/admin', as: 'financeAdmin' },
  { id: '14-admin-module-placeholder', path: '/admin/programs', as: 'superAdmin' },
];

for (const screen of SCREENS) {
  test(screen.id, async ({ page }) => {
    if (screen.as) await signIn(page, ACCOUNTS[screen.as]);
    for (const theme of THEMES) {
      // Set the theme as a visitor cookie and, when signed in, on the account.
      await page.context().addCookies([{ name: 'radar_theme', value: theme, url: process.env.WEB_URL ?? 'http://localhost:3000' }]);
      if (screen.as) await page.request.patch('/api/me/preferences', { data: { theme } });
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(screen.path);
        await page.waitForLoadState('networkidle');
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: path.join(OUT, `${screen.id}--${vp.name}-${theme}.jpg`), type: 'jpeg', quality: 82, fullPage: true });
      }
    }
    if (screen.as) await page.request.patch('/api/me/preferences', { data: { theme: 'system' } });
  });
}
