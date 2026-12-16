import {
  ForbiddenException,
  Injectable,
  SetMetadata,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type AccessState, type WorkspaceKey } from '@radar/contracts';
import type { RadarRequest } from '../../core/http.js';
import { AccessService } from './access.service.js';
import { allows } from './capability-engine.js';

const CAPABILITY = 'radar:capability';
interface CapabilityRequirement {
  navKey: string;
  min: Exclude<AccessState, 'hidden'>;
}

/**
 * Backend enforcement for module endpoints: `@RequireCapability('company.learning', 'active')`.
 * Uses the same engine as the navigation, so the UI and the API can never disagree.
 */
export const RequireCapability = (navKey: string, min: CapabilityRequirement['min'] = 'active') =>
  SetMetadata(CAPABILITY, { navKey, min } satisfies CapabilityRequirement);

@Injectable()
export class CapabilityGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly access: AccessService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = this.reflector.getAllAndOverride<CapabilityRequirement | undefined>(CAPABILITY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!req) return true;
    const request = ctx.switchToHttp().getRequest<RadarRequest>();
    if (!request.user) throw new ForbiddenException();
    const ws = req.navKey.split('.')[0] as WorkspaceKey;
    const nav = await this.access.navigation(request.user.id, ws);
    const item = nav.items.find((i) => i.key === req.navKey);
    if (!item || !allows(item.state, req.min)) throw new ForbiddenException('در مرحله‌ی فعلی به این بخش دسترسی ندارید.');
    return true;
  }
}

