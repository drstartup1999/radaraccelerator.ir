import { describe, expect, it } from 'vitest';
import { DEFAULT_HOME_CONTENT, homeContentSchema } from './content.js';

describe('home content schema', () => {
  it('accepts the default content', () => {
    expect(homeContentSchema.safeParse(DEFAULT_HOME_CONTENT).success).toBe(true);
  });
  it('rejects unsafe links', () => {
    for (const href of ['javascript:alert(1)', '//evil.example', 'http://plain.example', ' ']) {
      const c = structuredClone(DEFAULT_HOME_CONTENT);
      c.hero.primaryCta.href = href;
      expect(homeContentSchema.safeParse(c).success, href).toBe(false);
    }
  });
  it('accepts internal paths and https links', () => {
    for (const href of ['/programs', '/register?from=home', 'https://example.org/page']) {
      const c = structuredClone(DEFAULT_HOME_CONTENT);
      c.hero.primaryCta.href = href;
      expect(homeContentSchema.safeParse(c).success, href).toBe(true);
    }
  });
  it('limits the number of offerings and requires text', () => {
    const c = structuredClone(DEFAULT_HOME_CONTENT);
    c.offerings.items = [...c.offerings.items, ...c.offerings.items];
    expect(homeContentSchema.safeParse(c).success).toBe(false);
    const d = structuredClone(DEFAULT_HOME_CONTENT);
    d.hero.title = '   ';
    expect(homeContentSchema.safeParse(d).success).toBe(false);
  });
});

describe('program public info', () => {
  it('accepts empty info and valid slugs', async () => {
    const { programPublicInfoSchema, EMPTY_PROGRAM_PUBLIC_INFO, PROGRAM_SLUG } = await import('./programs.js');
    expect(programPublicInfoSchema.parse(EMPTY_PROGRAM_PUBLIC_INFO)).toEqual(EMPTY_PROGRAM_PUBLIC_INFO);
    expect(PROGRAM_SLUG.test('export-acceleration-2027')).toBe(true);
    for (const bad of ['Export', 'a--b', '-a', 'a b', 'برنامه']) expect(PROGRAM_SLUG.test(bad)).toBe(false);
  });
  it('limits eligibility to ten non-empty lines', async () => {
    const { programPublicInfoSchema } = await import('./programs.js');
    expect(programPublicInfoSchema.safeParse({ description: null, eligibility: Array(11).fill('x') }).success).toBe(false);
    expect(programPublicInfoSchema.safeParse({ description: null, eligibility: ['  '] }).success).toBe(false);
  });
});
