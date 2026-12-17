import { Module } from '@nestjs/common';
import { RegistryModule } from '../registry/registry.module.js';
import { AccessService } from './access.service.js';
import { CapabilityGuard } from './capability.guard.js';
import { MeController } from './me.controller.js';
import { PermissionProfilesController } from './permission-profiles.controller.js';

@Module({
  imports: [RegistryModule],
  controllers: [MeController, PermissionProfilesController],
  providers: [AccessService, CapabilityGuard],
  exports: [AccessService, CapabilityGuard],
})
export class AccessModule {}
