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
import { CouncilService } from './council.service.js';
import { DecisionsService } from './decisions.service.js';
import { EvaluationsService } from './evaluations.service.js';
import { AdmissionReportSource } from './report-source.js';
import { CompaniesModule } from '../companies/companies.service.js';

/** Admission: stage configuration (3.4), applications (4.2), staff evaluations and follow-up requests (5.2), council evaluations and result (5.4), decisions and their announcement (5.5). */
@Module({
  imports: [AccessModule, ProgramsModule, FormsModule, FilesModule, IdentityModule, CompaniesModule],
  controllers: [AdmissionAdminController],
  providers: [AdmissionAdminService, AdmissionService, ApplicationsService, EvaluationsService, CouncilService, DecisionsService, AdmissionReportSource],
  exports: [AdmissionService, ApplicationsService, EvaluationsService, CouncilService, DecisionsService],
})
export class AdmissionModule {}
