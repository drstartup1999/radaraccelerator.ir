import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { FormsModule } from '../forms/forms.module.js';
import { ProgramsModule } from '../programs/programs.module.js';
import { AdmissionAdminController } from './admission-admin.controller.js';
import { AdmissionAdminService } from './admission-admin.service.js';
import { AdmissionService } from './admission.service.js';
import { ApplicationsService } from './applications.service.js';

/** Admission: stage configuration now; applications (4.2); evaluations and decisions in phase 5. */
@Module({
  imports: [AccessModule, ProgramsModule, FormsModule],
  controllers: [AdmissionAdminController],
  providers: [AdmissionAdminService, AdmissionService, ApplicationsService],
  exports: [AdmissionService, ApplicationsService],
})
export class AdmissionModule {}
