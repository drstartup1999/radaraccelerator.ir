import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { FilesModule } from '../files/files.module.js';
import { FormsModule } from '../forms/forms.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { ProgramsModule } from '../programs/programs.module.js';
import { RoadmapAdminController, RoadmapAdminService } from './roadmap-admin.js';
import { ProgramReportsAdminController, ProgramReportsAdminService } from './report-admin.js';
import { IssueService } from './issue.service.js';
import { ProjectEvaluationService } from './project-evaluation.service.js';
import { ReportService } from './report.service.js';
import { RoadmapService } from './roadmap.service.js';
import { ProgramTasksAdminController, ProgramTasksAdminService } from './task-admin.js';
import { TaskService } from './task.service.js';
import { AccelerationReportSources } from './report-source.js';
import { CompaniesModule } from '../companies/companies.service.js';
import { AccelerationDashboardWidget } from './dashboard-widget.js';

/** Acceleration: program roadmap templates and company roadmaps (6.1a), program tasks and company tasks (6.1b), reporting activities and company reports (6.1c), council project evaluations (6.5b), issues and corrective actions (6.5c). */
@Module({
  imports: [AccessModule, ProgramsModule, IdentityModule, FilesModule, FormsModule, CompaniesModule],
  controllers: [RoadmapAdminController, ProgramTasksAdminController, ProgramReportsAdminController],
  providers: [RoadmapService, RoadmapAdminService, TaskService, ProgramTasksAdminService, ReportService, ProgramReportsAdminService, ProjectEvaluationService, IssueService, AccelerationReportSources, AccelerationDashboardWidget],
  exports: [RoadmapService, TaskService, ReportService, ProjectEvaluationService, IssueService],
})
export class AccelerationModule {}
