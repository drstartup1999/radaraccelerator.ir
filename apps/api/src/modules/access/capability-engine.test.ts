import type { AdminPermission, LifecyclePosition, Role } from '@radar/contracts';
import { describe, expect, it } from 'vitest';
import { MANIFESTS } from '../registry/manifests.js';
import { ModuleRegistry } from '../registry/module-registry.js';
import { allows, buildNavigation, canEnterWorkspace, effectiveAdminPermissions, hasAdminPermission, workspacesFor, type AccessContext } from './capability-engine.js';

const registry = new ModuleRegistry(MANIFESTS);

function ctx(roles: Role[], opts: Partial<Omit<AccessContext, 'roles'>> & { perms?: AdminPermission[] } = {}): AccessContext {
  return {
    roles: new Set(roles),
    adminPermissions: new Set(opts.perms ?? []),
    lifecycle: opts.lifecycle ?? null,
    disabledModules: opts.disabledModules ?? new Set(),
  };
}

const states = (items: { key: string; state: string }[]) => Object.fromEntries(items.map((i) => [i.key, i.state]));

describe('module registry', () => {
  it('loads all manifests without conflicts', () => {
    expect(registry.modules.size).toBe(MANIFESTS.length);
  });
  it('rejects duplicate routes', () => {
    const m = MANIFESTS.find((x) => x.key === 'programs')!;
    expect(() => new ModuleRegistry([m, { ...m, key: 'programs-copy', nav: m.nav.map((n) => ({ ...n, key: `${n.key}2` })) }])).toThrow(/Duplicate route/);
  });
  it('keeps the spec module counts per workspace (company 6, coach 5, mentor 4, council 3, admin 8)', () => {
    expect(registry.nav('company')).toHaveLength(6);
    expect(registry.nav('coach')).toHaveLength(5);
    expect(registry.nav('mentor')).toHaveLength(4);
    expect(registry.nav('council')).toHaveLength(3);
    expect(registry.nav('admin')).toHaveLength(8);
  });
});

describe('workspace entry (permission matrix)', () => {
  const matrix: [Role, string[]][] = [
    ['company_member', ['company']],
    ['coach', ['coach']],
    ['mentor', ['mentor']],
    ['evaluator', ['mentor']],
    ['council', ['council']],
    ['admin', ['admin']],
    ['super_admin', ['admin']],
  ];
  it.each(matrix)('%s enters only %j', (role, allowed) => {
    expect(workspacesFor(ctx([role]))).toEqual(allowed);
    for (const ws of ['company', 'coach', 'mentor', 'council', 'admin'] as const) {
      expect(canEnterWorkspace(ctx([role]), ws)).toBe(allowed.includes(ws));
    }
  });
  it('a user with several roles gets each workspace', () => {
    expect(workspacesFor(ctx(['coach', 'mentor']))).toEqual(['coach', 'mentor']);
  });
  it('builds no navigation for a workspace the user cannot enter', () => {
    expect(buildNavigation(registry, 'admin', ctx(['coach']))).toEqual([]);
  });
});

describe('company lifecycle gating (Company spec §15)', () => {
  const expected: Record<LifecyclePosition, Record<string, string>> = {
    registered: { 'company.dashboard': 'active', 'company.profile': 'active', 'company.learning': 'preview', 'company.tasks': 'locked', 'company.communication': 'locked', 'company.performance': 'locked' },
    applicant: { 'company.dashboard': 'active', 'company.profile': 'limited', 'company.learning': 'preview', 'company.tasks': 'limited', 'company.communication': 'limited', 'company.performance': 'locked' },
    participant: { 'company.dashboard': 'active', 'company.profile': 'active', 'company.learning': 'active', 'company.tasks': 'active', 'company.communication': 'active', 'company.performance': 'active' },
    graduated: { 'company.dashboard': 'active', 'company.profile': 'limited', 'company.learning': 'archived', 'company.tasks': 'archived', 'company.communication': 'limited', 'company.performance': 'archived' },
  };
  it.each(Object.entries(expected))('%s', (position, map) => {
    const items = buildNavigation(registry, 'company', ctx(['company_member'], { lifecycle: position as LifecyclePosition }));
    expect(states(items)).toEqual(map);
  });
  it('all six modules stay visible at every level', () => {
    for (const p of ['registered', 'applicant', 'participant', 'graduated'] as const) {
      expect(buildNavigation(registry, 'company', ctx(['company_member'], { lifecycle: p }))).toHaveLength(6);
    }
  });
  it('a locked module explains why and points to the next step, not the dashboard', () => {
    const item = buildNavigation(registry, 'company', ctx(['company_member'], { lifecycle: 'registered' })).find((i) => i.key === 'company.learning')!;
    expect(item.gate?.reason).toContain('پذیرش');
    expect(item.gate?.requirement).toBeTruthy();
    expect(item.gate?.cta?.href).toBe('/workspace/company/application');
  });
  it('graduated companies get no misleading CTA', () => {
    const item = buildNavigation(registry, 'company', ctx(['company_member'], { lifecycle: 'graduated' })).find((i) => i.key === 'company.learning')!;
    expect(item.gate?.cta).toBeNull();
  });
});

describe('admin granular permissions (Admin spec §5.3)', () => {
  it('super admin sees all eight modules', () => {
    expect(buildNavigation(registry, 'admin', ctx(['super_admin']))).toHaveLength(8);
  });
  it('financial admin sees dashboard, finance and reports only', () => {
    const items = buildNavigation(registry, 'admin', ctx(['admin'], { perms: ['finance.manage', 'reports.view'] }));
    expect(items.map((i) => i.key)).toEqual(['admin.dashboard', 'admin.finance', 'admin.reports']);
  });
  it('manage implies view, view does not imply manage', () => {
    const c = ctx(['admin'], { perms: ['finance.manage', 'users.view'] });
    expect(hasAdminPermission(c, 'finance.view')).toBe(true);
    expect(hasAdminPermission(c, 'users.manage')).toBe(false);
  });
  it('a sensitive permission implies view of its area but not manage', () => {
    const c = ctx(['admin'], { perms: ['users.permissions'] });
    expect(hasAdminPermission(c, 'users.view')).toBe(true);
    expect(hasAdminPermission(c, 'users.manage')).toBe(false);
  });
  it('leftover grants give nothing without the admin role', () => {
    const c = ctx(['coach'], { perms: ['finance.manage'] });
    expect(hasAdminPermission(c, 'finance.view')).toBe(false);
    expect(effectiveAdminPermissions(c)).toEqual([]);
  });
  it('lists the effective permissions for the interface', () => {
    expect(effectiveAdminPermissions(ctx(['admin'], { perms: ['finance.manage'] }))).toEqual(['finance.view', 'finance.manage']);
    expect(effectiveAdminPermissions(ctx(['super_admin']))).toContain('backup.manage');
  });
});

describe('mentor and evaluator share one workspace', () => {
  it('an evaluator only sees evaluations', () => {
    expect(buildNavigation(registry, 'mentor', ctx(['evaluator'])).map((i) => i.key)).toEqual(['mentor.dashboard', 'mentor.evaluations']);
  });
  it('a mentor sees all four modules', () => {
    expect(buildNavigation(registry, 'mentor', ctx(['mentor']))).toHaveLength(4);
  });
});

describe('feature flags', () => {
  it('a disabled module disappears from navigation', () => {
    const items = buildNavigation(registry, 'coach', ctx(['coach'], { disabledModules: new Set(['calendar']) }));
    expect(items.map((i) => i.key)).not.toContain('coach.meetings');
  });
});

describe('allows', () => {
  it.each([
    ['active', 'active', true], ['limited', 'active', false], ['limited', 'limited', true],
    ['archived', 'archived', true], ['active', 'archived', true], ['preview', 'archived', false],
    ['locked', 'preview', false], ['hidden', 'locked', false],
  ] as const)('%s ≥ %s → %s', (state, min, out) => expect(allows(state, min)).toBe(out));
});
