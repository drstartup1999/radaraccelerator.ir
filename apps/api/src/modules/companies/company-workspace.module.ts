import { AdminIssuesController, CoachIssuesController } from './issues.controller.js';
import { CompanyIssuesService } from './issues.service.js';
import { CoachProjectEvaluationsController, CouncilProjectsController, ProgramProjectEvaluationsController } from './project-evaluations.controller.js';
import { ProjectEvaluationsWorkspaceService } from './project-evaluations.service.js';
import { AccelerationModule } from '../acceleration/acceleration.module.js';
import { CoachMonitoringController, CompanyProgramController } from './roadmaps.controller.js';
import { CompanyRoadmapsService } from './roadmaps.service.js';
import { CoachLearningController, CompanyLearningController } from './learning.controller.js';
import { CompanyLearningService } from './learning.service.js';
import { LearningModule } from '../learning/learning.module.js';
import { CoachReportsController, CompanyReportsController } from './reports.controller.js';
import { CompanyReportsService } from './reports.service.js';
import { CoachTasksController, CompanyTasksController } from './tasks.controller.js';
import { CompanyTasksService } from './tasks.service.js';
import { BadRequestException, Body, Controller, Delete, Get, Module, Param, ParseUUIDPipe, Post, Put, Query, Req, Res, StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import {
  conditionSubmitSchema,
  addMemberSchema,
  replyInfoRequestSchema,
  saveApplicationSchema,
  saveCompanyProfileSchema,
  startApplicationSchema,
  submitApplicationSchema,
  updateMemberSchema,
  type ApplicationDetail,
  type ApplicationPage,
  type CompanyDashboard, type CompanyPerformanceView,
  type CompanyProfileView,
  type CompanyDocumentsView,
  type FileMeta,
  type TeamView,
} from '@radar/contracts';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { AccessModule } from '../access/access.module.js';
import { RequireCapability } from '../access/capability.guard.js';
import { AdmissionModule } from '../admission/admission.module.js';
import { FilesModule } from '../files/files.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { ProgramsModule } from '../programs/programs.module.js';
import { CoachAdmissionService } from './coach-admission.service.js';
import { CoachAdmissionController, CoachCompaniesController, CoachDashboardController } from './coach-workspace.controller.js';
import { CoachWorkspaceService } from './coach-workspace.service.js';
import { CompanyDocumentsService } from './company-documents.service.js';
import { CompanyApplicationService } from './company-application.service.js';
import { CompanyWorkspaceService } from './company-workspace.service.js';
import { CouncilAdmissionController, CouncilDashboardController } from './council-workspace.controller.js';
import { CouncilWorkspaceService } from './council-workspace.service.js';
import { MentorEvaluationsService } from './mentor-evaluations.service.js';
import { MentorDashboardController, MentorEvaluationsController } from './mentor-workspace.controller.js';
import { FinanceEntitlementsModule } from '../finance/entitlements.js';
import { CompaniesModule } from './companies.service.js';

const actor = (user: SessionUser, req: RadarRequest) => ({ id: user.id, ip: clientIp(req) });

/** Company workspace › Dashboard. */
@Controller('workspace/company')
export class CompanyWorkspaceController {
  constructor(private readonly company: CompanyWorkspaceService) {}

  @RequireCapability('company.performance', 'archived')
  @Get('performance')
  performance(@CurrentUser() user: SessionUser): Promise<CompanyPerformanceView> {
    return this.company.performance(user.id);
  }

  @RequireCapability('company.dashboard')
  @Get('dashboard')
  dashboard(@CurrentUser() user: SessionUser): Promise<CompanyDashboard> {
    return this.company.dashboard(user.id);
  }

  /** Company Profile & Team: readable while the module is at least limited; the service decides what may change. */
  @RequireCapability('company.profile', 'limited')
  @Get('profile')
  profile(@CurrentUser() user: SessionUser): Promise<CompanyProfileView> {
    return this.company.profile(user.id);
  }

  @RequireCapability('company.profile', 'limited')
  @Put('profile')
  saveProfile(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: saveCompanyProfileSchema }) body: z.output<typeof saveCompanyProfileSchema>): Promise<CompanyProfileView> {
    return this.company.saveProfile(actor(user, req), body);
  }

  @RequireCapability('company.profile', 'limited')
  @Get('team')
  team(@CurrentUser() user: SessionUser): Promise<TeamView> {
    return this.company.team(user.id);
  }

  @RequireCapability('company.profile', 'limited')
  @Post('team')
  add(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: addMemberSchema }) body: z.output<typeof addMemberSchema>): Promise<TeamView> {
    return this.company.addMember(actor(user, req), body);
  }

  @RequireCapability('company.profile', 'limited')
  @Put('team/:id')
  update(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: updateMemberSchema }) body: z.output<typeof updateMemberSchema>): Promise<TeamView> {
    return this.company.updateMember(actor(user, req), id, body);
  }

  @RequireCapability('company.profile', 'limited')
  @Delete('team/:id')
  remove(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string): Promise<TeamView> {
    return this.company.removeMember(actor(user, req), id);
  }
}

/** Company workspace › Admission application (§13.2 C). Readable while the module is at least limited; the service decides who may change it. */
@Controller('workspace/company/application')
export class CompanyApplicationController {
  constructor(private readonly applications: CompanyApplicationService) {}

  @RequireCapability('company.profile', 'limited')
  @Get()
  page(@CurrentUser() user: SessionUser): Promise<ApplicationPage> {
    return this.applications.page(user.id);
  }

  @RequireCapability('company.profile', 'limited')
  @Post()
  start(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: startApplicationSchema }) body: z.output<typeof startApplicationSchema>): Promise<ApplicationPage> {
    return this.applications.start(actor(user, req), body.programId);
  }

  @RequireCapability('company.profile', 'limited')
  @Put(':id')
  save(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: saveApplicationSchema }) body: z.output<typeof saveApplicationSchema>): Promise<ApplicationDetail> {
    return this.applications.save(actor(user, req), id, body);
  }

  @RequireCapability('company.profile', 'limited')
  @Post(':id/submit')
  submit(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: submitApplicationSchema }) body: z.output<typeof submitApplicationSchema>): Promise<ApplicationPage> {
    return this.applications.submit(actor(user, req), id, body);
  }

  /** Raw file body (application/octet-stream); the file name comes in the query string. */
  @RequireCapability('company.profile', 'limited')
  @Post(':id/files')
  upload(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Query('field') field: string, @Query('name') name: string): Promise<FileMeta> {
    const body = (req as unknown as { body: unknown }).body;
    if (!Buffer.isBuffer(body)) throw new BadRequestException({ message: 'فایل دریافت نشد.', code: 'empty' });
    return this.applications.upload(actor(user, req), id, { field: String(field ?? ''), name: String(name ?? 'file'), body });
  }

  @RequireCapability('company.profile', 'limited')
  @Post(':id/discard')
  discard(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: submitApplicationSchema }) body: z.output<typeof submitApplicationSchema>): Promise<ApplicationPage> {
    return this.applications.discard(actor(user, req), id, body);
  }

  /** Answer to a follow-up request from the program's staff (Coach spec §3.3 B.3). */
  @RequireCapability('company.profile', 'limited')
  @Post('requests/:requestId/reply')
  reply(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('requestId', ParseUUIDPipe) requestId: string, @Body({ schema: replyInfoRequestSchema }) body: z.output<typeof replyInfoRequestSchema>): Promise<ApplicationPage> {
    return this.applications.replyRequest(actor(user, req), requestId, body.body);
  }
}

/** Company workspace › files of the member's own company (authorized download through the backend). */
@Controller('workspace/company/files')
export class CompanyFilesController {
  constructor(private readonly applications: CompanyApplicationService) {}

  @RequireCapability('company.profile', 'limited')
  @Get(':id')
  async download(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string, @Res({ passthrough: true }) res: Response): Promise<StreamableFile> {
    const f = await this.applications.download(user.id, id);
    res.setHeader('Content-Type', f.mime);
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(f.meta.name)}`);
    res.setHeader('Content-Length', String(f.meta.size));
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return new StreamableFile(f.stream);
  }
}

/** Company workspace › Company documents (§13.2 E, P-36). */
/** Company workspace › Admission conditions (§13.2 D, P-41): evidence for each condition of a conditional admission. */
@Controller('workspace/company/conditions')
export class CompanyConditionsController {
  constructor(private readonly application: CompanyApplicationService) {}

  /** Raw file body (application/octet-stream); the file name comes in the query string. */
  @RequireCapability('company.profile', 'limited')
  @Post(':id/files')
  upload(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Query('name') name: string): Promise<FileMeta> {
    const body = (req as unknown as { body: unknown }).body;
    if (!Buffer.isBuffer(body)) throw new BadRequestException({ message: 'فایل دریافت نشد.', code: 'empty' });
    return this.application.uploadConditionFile(actor(user, req), id, { name: String(name ?? 'file'), body });
  }

  @RequireCapability('company.profile', 'limited')
  @Post(':id')
  submit(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: conditionSubmitSchema }) body: z.output<typeof conditionSubmitSchema>): Promise<ApplicationPage> {
    return this.application.submitCondition(actor(user, req), id, body);
  }
}

@Controller('workspace/company/documents')
export class CompanyDocumentsController {
  constructor(private readonly documents: CompanyDocumentsService) {}

  @RequireCapability('company.profile', 'limited')
  @Get()
  view(@CurrentUser() user: SessionUser): Promise<CompanyDocumentsView> {
    return this.documents.view(user.id);
  }

  /** Raw file body (application/octet-stream); the file name comes in the query string. */
  @RequireCapability('company.profile', 'limited')
  @Post()
  upload(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Query('name') name: string): Promise<FileMeta> {
    const body = (req as unknown as { body: unknown }).body;
    if (!Buffer.isBuffer(body)) throw new BadRequestException({ message: 'فایل دریافت نشد.', code: 'empty' });
    return this.documents.upload(actor(user, req), { name: String(name ?? 'file'), body });
  }

  @RequireCapability('company.profile', 'limited')
  @Delete(':id')
  remove(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string): Promise<CompanyDocumentsView> {
    return this.documents.remove(actor(user, req), id);
  }
}

/** Company, coach, mentor/evaluator and council workspaces over companies (coach views reuse the company services). Separate from CompaniesModule (which identity imports) so it can use identity, programs and admission without a cycle. */
@Module({
  imports: [AccessModule, IdentityModule, ProgramsModule, AdmissionModule, FilesModule, AccelerationModule, LearningModule, CompaniesModule, FinanceEntitlementsModule],
  controllers: [CompanyWorkspaceController, CompanyApplicationController, CompanyConditionsController, CompanyFilesController, CompanyDocumentsController, CoachDashboardController, CoachCompaniesController, CoachAdmissionController, MentorDashboardController, MentorEvaluationsController, CouncilDashboardController, CouncilAdmissionController, CoachMonitoringController, CompanyProgramController, CoachTasksController, CompanyTasksController, CoachReportsController, CompanyReportsController, CompanyLearningController, CoachLearningController, CoachProjectEvaluationsController, CouncilProjectsController, ProgramProjectEvaluationsController, CoachIssuesController, AdminIssuesController],
  providers: [CompanyWorkspaceService, CompanyApplicationService, CompanyDocumentsService, CoachWorkspaceService, CoachAdmissionService, MentorEvaluationsService, CouncilWorkspaceService, CompanyRoadmapsService, CompanyTasksService, CompanyReportsService, CompanyLearningService, ProjectEvaluationsWorkspaceService, CompanyIssuesService],
})
export class CompanyWorkspaceModule {}
