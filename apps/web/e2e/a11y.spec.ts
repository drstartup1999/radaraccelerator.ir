import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { ACCOUNTS, signIn } from './helpers';

/**
 * Accessibility audit (8.1b): every page without a dynamic segment is scanned with axe-core for
 * WCAG 2.1 A/AA and best-practice rules, in light and dark, signed in as the workspace's role.
 * The page list comes from the app directory, so a new page is covered without editing this file.
 */
const APP = path.join(import.meta.dirname, '../src/app');

function routes(dir: string, parts: string[] = []): string[] {
  const out: string[] = [];
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f);
    if (!statSync(p).isDirectory()) {
      if (f === 'page.tsx') out.push('/' + parts.join('/'));
      continue;
    }
    if (f.startsWith('[') || f === 'api') continue; // dynamic segments need data; the API proxy has no pages
    out.push(...routes(p, f.startsWith('(') ? parts : [...parts, f]));
  }
  return out;
}

const ROLE: Record<string, string> = {
  admin: ACCOUNTS.superAdmin,
  coach: ACCOUNTS.coach,
  mentor: ACCOUNTS.mentor,
  council: ACCOUNTS.council,
  workspace: ACCOUNTS.companyL3,
};
const ALL = routes(APP).filter((r) => !r.startsWith('/review'));
const groupOf = (r: string) => (ROLE[r.split('/')[1] ?? ''] ? r.split('/')[1]! : 'public');

for (const scheme of ['light', 'dark'] as const) {
  for (const group of ['public', ...Object.keys(ROLE)]) {
    test(`${group} pages pass axe (${scheme})`, async ({ browser }) => {
      test.setTimeout(240_000);
      const ctx = await browser.newContext({ colorScheme: scheme });
      const page = await ctx.newPage();
      if (group !== 'public') await signIn(page, ROLE[group]!);
      const found: string[] = [];
      for (const r of ALL.filter((x) => groupOf(x) === group)) {
        await page.goto(r, { waitUntil: 'networkidle' });
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']).analyze();
        for (const v of violations) found.push(`${r}: ${v.id} (${v.impact}) ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')}`);
      }
      await ctx.close();
      expect(found).toEqual([]);
    });
  }
}
