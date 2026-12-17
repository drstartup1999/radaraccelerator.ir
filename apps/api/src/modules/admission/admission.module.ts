import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { FormsModule } from '../forms/forms.module.js';
import { ProgramsModule } from '../programs/programs.module.js';
import { AdmissionAdminController } from './admission-admin.controller.js';
import { AdmissionAdminService } from './admission-admin.service.js';
import { AdmissionService } from './admission.service.js';

/** Admission: stage configuration now; applications, evaluations and decisions in 4.2 and phase 5. */
@Module({
  imports: [AccessModule, ProgramsModule, FormsModule],
  controllers: [AdmissionAdminController],
  providers: [AdmissionAdminService, AdmissionService],
  exports: [AdmissionService],
})
export class AdmissionModule {}
