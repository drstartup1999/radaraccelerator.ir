import type { AccessState, LifecyclePosition } from './access.js';
import type { WorkspaceKey } from './workspaces.js';

/** Lucide icon names allowed in navigation (kept as strings so the API stays UI-free). */
export type NavIcon =
  | 'layout-dashboard' | 'building-2' | 'graduation-cap' | 'list-checks' | 'messages-square'
  | 'chart-line' | 'clipboard-check' | 'activity' | 'calendar-days' | 'users' | 'handshake'
  | 'file-text' | 'scale' | 'folder-kanban' | 'shield-check' | 'globe' | 'wallet' | 'life-buoy'
  | 'settings';

export interface NavGate {
  /** Why the feature is unavailable right now. */
  reason: string;
  /** The level or condition that unlocks it. */
  requirement: string;
  /** Steps to unlock, in order. */
  steps: string[];
  /** Context-aware next action (never a plain "back to dashboard"). */
  cta: { label: string; href: string } | null;
}

export interface NavItem {
  key: string;
  module: string;
  label: string;
  description: string;
  href: string;
  icon: NavIcon;
  state: Exclude<AccessState, 'hidden'>;
  gate: NavGate | null;
}

export interface WorkspaceNavigation {
  workspace: WorkspaceKey;
  items: NavItem[];
  /** Company only: the lifecycle position the gating was computed for. */
  lifecycle: LifecyclePosition | null;
  /** Company only: the enrollment the workspace is showing. */
  program: { id: string; title: string } | null;
}
