import { WORKSPACE_BASE_PATH, type WorkspaceKey } from '@radar/contracts';
import type { ModuleManifest, NavEntry } from './manifest.js';

export interface RegisteredNavEntry extends NavEntry {
  module: string;
  href: string;
}

/** Validates manifests once at startup; a broken manifest stops the app instead of misbehaving later. */
export class ModuleRegistry {
  readonly modules: ReadonlyMap<string, ModuleManifest>;
  private readonly navByWorkspace = new Map<WorkspaceKey, RegisteredNavEntry[]>();

  constructor(manifests: ModuleManifest[]) {
    const modules = new Map<string, ModuleManifest>();
    const navKeys = new Set<string>();
    const hrefs = new Set<string>();
    for (const m of manifests) {
      if (!/^[a-z][a-z0-9-]*$/.test(m.key)) throw new Error(`Invalid module key "${m.key}"`);
      if (modules.has(m.key)) throw new Error(`Duplicate module "${m.key}"`);
      modules.set(m.key, m);
      for (const n of m.nav) {
        if (navKeys.has(n.key)) throw new Error(`Duplicate nav key "${n.key}" (module ${m.key})`);
        if (!n.key.startsWith(`${n.workspace}.`)) throw new Error(`Nav key "${n.key}" must start with "${n.workspace}."`);
        if (n.access.kind === 'lifecycle' && n.workspace !== 'company') {
          throw new Error(`Lifecycle rules apply to the company workspace only ("${n.key}")`);
        }
        if (n.access.kind === 'adminPermission' && n.workspace !== 'admin') {
          throw new Error(`Admin permission rules apply to the admin workspace only ("${n.key}")`);
        }
        const href = `${WORKSPACE_BASE_PATH[n.workspace]}${n.path}`;
        if (hrefs.has(href)) throw new Error(`Duplicate route "${href}" (${n.key})`);
        navKeys.add(n.key);
        hrefs.add(href);
        const list = this.navByWorkspace.get(n.workspace) ?? [];
        list.push({ ...n, module: m.key, href });
        this.navByWorkspace.set(n.workspace, list);
      }
    }
    for (const list of this.navByWorkspace.values()) list.sort((a, b) => a.order - b.order);
    this.modules = modules;
  }

  nav(workspace: WorkspaceKey): readonly RegisteredNavEntry[] {
    return this.navByWorkspace.get(workspace) ?? [];
  }
}
