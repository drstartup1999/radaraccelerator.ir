import type {
  AccessState,
  AdminPermission,
  LifecyclePosition,
  NavIcon,
  Role,
  WorkspaceKey,
} from '@radar/contracts';

/** Copy shown on an access-gated page for one lifecycle position (Company spec §15.B). */
export interface GateCopy {
  reason: string;
  requirement: string;
  steps: string[];
}

export type AccessRule =
  /** Anyone who may enter the workspace. */
  | { kind: 'always' }
  /** Company workspace: state follows the enrollment's lifecycle position (Company spec §15). */
  | {
      kind: 'lifecycle';
      states: Record<LifecyclePosition, Exclude<AccessState, 'hidden'>>;
      gates?: Partial<Record<LifecyclePosition, GateCopy>>;
    }
  /** Admin workspace: granular permission profiles (Admin spec §5.3). x.manage implies x.view. */
  | { kind: 'adminPermission'; anyOf: AdminPermission[] }
  /** Shared workspaces where roles differ (e.g. Mentor vs Evaluator). */
  | { kind: 'roles'; anyOf: Role[] };

export interface NavEntry {
  /** Globally unique, e.g. "company.learning". */
  key: string;
  workspace: WorkspaceKey;
  label: string;
  description: string;
  /** Path under the workspace base path ("" = workspace home). */
  path: string;
  icon: NavIcon;
  order: number;
  access: AccessRule;
}

export interface ModuleManifest {
  key: string;
  title: string;
  kind: 'core' | 'domain';
  /** Short description of what the module owns (see docs/architecture/module-map.md). */
  owns: string;
  nav: NavEntry[];
  /** Domain events this module publishes. */
  events: string[];
}

export function defineModule(manifest: ModuleManifest): ModuleManifest {
  return manifest;
}
