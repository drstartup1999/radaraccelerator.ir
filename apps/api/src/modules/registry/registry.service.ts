import { Injectable } from '@nestjs/common';
import type { WorkspaceKey } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { MANIFESTS } from './manifests.js';
import { ModuleRegistry } from './module-registry.js';

@Injectable()
export class RegistryService {
  readonly registry = new ModuleRegistry(MANIFESTS);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Feature flags. A program-level row overrides the platform-level row; no row = enabled.
   */
  async disabledModules(workspace: WorkspaceKey, programId: string | null): Promise<Set<string>> {
    const rows = await this.prisma.client.moduleActivation.findMany({
      where: { workspace, OR: [{ programId: null }, ...(programId ? [{ programId }] : [])] },
    });
    const decided = new Map<string, boolean>();
    for (const r of rows.filter((r) => r.programId === null)) decided.set(r.moduleKey, r.enabled);
    for (const r of rows.filter((r) => r.programId !== null)) decided.set(r.moduleKey, r.enabled);
    return new Set([...decided].filter(([, enabled]) => !enabled).map(([k]) => k));
  }
}
