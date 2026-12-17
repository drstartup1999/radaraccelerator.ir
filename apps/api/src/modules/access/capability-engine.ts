import {
  ADMIN_PERMISSIONS,
  expandPermissions,
  WORKSPACE_BASE_PATH,
  WORKSPACE_ROLES,
  WORKSPACES,
  type AccessState,
  type AdminPermission,
  type LifecyclePosition,
  type NavGate,
  type NavItem,
  type Role,
  type WorkspaceKey,
} from '@radar/contracts';
import type { ModuleRegistry, RegisteredNavEntry } from '../registry/module-registry.js';

/**
 * The central capability engine. The ONLY place that decides what a user may see or do per module.
 * Pure and synchronous: callers load the context, this computes states. Pages and controllers never
 * re-implement role or lifecycle checks.
 */
export interface AccessContext {
  roles: ReadonlySet<Role>;
  adminPermissions: ReadonlySet<AdminPermission>;
  /** Company users only: position of the enrollment being shown. */
  lifecycle: LifecyclePosition | null;
  /** Modules switched off by feature flags for this workspace / program. */
  disabledModules: ReadonlySet<string>;
}

export function isSuperAdmin(ctx: AccessContext): boolean {
  return ctx.roles.has('super_admin');
}

export function canEnterWorkspace(ctx: AccessContext, ws: WorkspaceKey): boolean {
  return (WORKSPACE_ROLES[ws] as readonly Role[]).some((r) => ctx.roles.has(r));
}

/** Workspaces the user can enter, in landing priority order. */
export function workspacesFor(ctx: AccessContext): WorkspaceKey[] {
  const order: WorkspaceKey[] = ['admin', 'council', 'coach', 'mentor', 'company'];
  return order.filter((ws) => WORKSPACES.includes(ws) && canEnterWorkspace(ctx, ws));
}

/**
 * Admin permissions count only for holders of the admin role (a removed admin keeps no access through
 * leftover grants). Super admins hold every permission. Any permission in an area implies its view.
 */
export function hasAdminPermission(ctx: AccessContext, perm: AdminPermission): boolean {
  if (isSuperAdmin(ctx)) return true;
  if (!ctx.roles.has('admin')) return false;
  if (ctx.adminPermissions.has(perm)) return true;
  if (perm.endsWith('.view')) {
    const area = `${perm.split('.')[0]}.`;
    return [...ctx.adminPermissions].some((p) => p.startsWith(area));
  }
  return false;
}

/** The full list `hasAdminPermission` allows, for the interface (Me.adminPermissions). */
export function effectiveAdminPermissions(ctx: AccessContext): AdminPermission[] {
  if (isSuperAdmin(ctx)) return [...ADMIN_PERMISSIONS];
  if (!ctx.roles.has('admin')) return [];
  return expandPermissions(ctx.adminPermissions);
}

export function stateFor(entry: RegisteredNavEntry, ctx: AccessContext): AccessState {
  if (ctx.disabledModules.has(entry.module)) return 'hidden';
  if (!canEnterWorkspace(ctx, entry.workspace)) return 'hidden';
  const rule = entry.access;
  switch (rule.kind) {
    case 'always':
      return 'active';
    case 'roles':
      return rule.anyOf.some((r) => ctx.roles.has(r)) ? 'active' : 'hidden';
    case 'adminPermission':
      return rule.anyOf.some((p) => hasAdminPermission(ctx, p)) ? 'active' : 'hidden';
    case 'lifecycle':
      return rule.states[ctx.lifecycle ?? 'registered'];
  }
}

/** Context-aware next action for a company at this lifecycle position (Company spec §15.C). */
export function lifecycleCta(position: LifecyclePosition): NavGate['cta'] {
  const base = WORKSPACE_BASE_PATH.company;
  switch (position) {
    case 'registered':
      return { label: 'تکمیل درخواست پذیرش', href: `${base}/company/application` };
    case 'applicant':
      return { label: 'پیگیری وضعیت درخواست', href: `${base}/company/application` };
    case 'participant':
      return { label: 'رفتن به فعالیت‌های برنامه', href: `${base}/tasks` };
    case 'graduated':
      return null;
  }
}

const STATE_REASON: Record<'limited' | 'preview' | 'locked' | 'archived', string> = {
  limited: 'در مرحله‌ی فعلی فقط بخشی از امکانات این قسمت در دسترس است.',
  preview: 'در مرحله‌ی فعلی فقط معرفی این قسمت را می‌بینید.',
  locked: 'این قسمت در مرحله‌ی فعلی در دسترس نیست.',
  archived: 'این قسمت فقط برای مشاهده‌ی سوابق باز است و فعالیت جدید ممکن نیست.',
};

function gateFor(entry: RegisteredNavEntry, state: AccessState, ctx: AccessContext): NavGate | null {
  if (state === 'active' || state === 'hidden') return null;
  const position = ctx.lifecycle ?? 'registered';
  const copy = entry.access.kind === 'lifecycle' ? entry.access.gates?.[position] : undefined;
  return {
    reason: copy?.reason ?? STATE_REASON[state],
    requirement: copy?.requirement ?? '',
    steps: copy?.steps ?? [],
    cta: entry.workspace === 'company' ? lifecycleCta(position) : null,
  };
}

export function buildNavigation(registry: ModuleRegistry, ws: WorkspaceKey, ctx: AccessContext): NavItem[] {
  const items: NavItem[] = [];
  for (const entry of registry.nav(ws)) {
    const state = stateFor(entry, ctx);
    if (state === 'hidden') continue;
    items.push({
      key: entry.key,
      module: entry.module,
      label: entry.label,
      description: entry.description,
      href: entry.href,
      icon: entry.icon,
      state,
      gate: gateFor(entry, state, ctx),
    });
  }
  return items;
}

const RANK: Record<AccessState, number> = { hidden: 0, locked: 1, preview: 2, archived: 3, limited: 4, active: 5 };

/** Backend enforcement helper: true when `state` is at least `min`. */
export function allows(state: AccessState, min: Exclude<AccessState, 'hidden'>): boolean {
  if (min === 'archived') return state === 'archived' || state === 'limited' || state === 'active';
  return RANK[state] >= RANK[min];
}
