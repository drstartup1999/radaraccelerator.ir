import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { FormsAdminController } from './forms-admin.controller.js';
import { FormsAdminService } from './forms-admin.service.js';
import { FormsService } from './forms.service.js';

/** Form & assessment builder and reusable templates. Other modules reference FormVersion ids through FormsService. */
@Module({
  imports: [AccessModule, IdentityModule],
  controllers: [FormsAdminController],
  providers: [FormsAdminService, FormsService],
  exports: [FormsService],
})
export class FormsModule {}
