import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { FilesModule } from '../files/files.module.js';
import { FormsModule } from '../forms/forms.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { ProgramsModule } from '../programs/programs.module.js';
import { AdmissionAdminController } from './admission-admin.controller.js';
import { AdmissionAdminService } from './admission-admin.service.js';
import { AdmissionService } from './admission.service.js';
import { ApplicationsService } from './applications.service.js';
import { EvaluationsService } from './evaluations.service.js';

/** Admission: stage configuration (3.4), applications (4.2), staff evaluations and follow-up requests (5.2); decisions later in phase 5. */
@Module({
  imports: [AccessModule, ProgramsModule, FormsModule, FilesModule, IdentityModule],
  controllers: [AdmissionAdminController],
  providers: [AdmissionAdminService, AdmissionService, ApplicationsService, EvaluationsService],
  exports: [AdmissionService, ApplicationsService, EvaluationsService],
})
export class AdmissionModule {}
