import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { FilesModule } from '../files/files.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { ProgramsModule } from '../programs/programs.module.js';
import { LearningAdminController, LearningAdminService } from './learning-admin.js';
import { LearningService } from './learning.service.js';
import { LearningReportSource } from './report-source.js';
import { CompaniesModule } from '../companies/companies.service.js';

/** Learning: the educational library, courses, lessons and company progress (6.2a, P-45). Other modules use LearningService. */
@Module({
  imports: [AccessModule, ProgramsModule, IdentityModule, FilesModule, CompaniesModule],
  controllers: [LearningAdminController],
  providers: [LearningService, LearningAdminService, LearningReportSource],
  exports: [LearningService],
})
export class LearningModule {}
