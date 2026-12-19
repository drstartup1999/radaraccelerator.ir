import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { FilesModule } from '../files/files.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { AdminCrmController, CoachCrmController } from './crm.controller.js';
import { CrmService } from './crm.service.js';

/** Internal CRM (Admin §6.2; 7.3d, P-65): relationships, contacts, follow-ups and an append-only history. */
@Module({
  imports: [AccessModule, IdentityModule, FilesModule],
  controllers: [AdminCrmController, CoachCrmController],
  providers: [CrmService],
  exports: [CrmService],
})
export class CrmModule {}
