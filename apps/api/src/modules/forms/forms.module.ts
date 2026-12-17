import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { FormsAdminController } from './forms-admin.controller.js';
import { FormsAdminService } from './forms-admin.service.js';

/** Form & assessment builder and reusable templates. Other modules will reference FormVersion ids. */
@Module({
  imports: [AccessModule, IdentityModule],
  controllers: [FormsAdminController],
  providers: [FormsAdminService],
})
export class FormsModule {}
