import { Body, Controller, Get, HttpCode, Module, Param, ParseUUIDPipe, Post, Put, Query, Req, Res, StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import { announceSchema, graduateSchema, applicantQuerySchema, closeCouncilSchema, coachTagsSchema, companyQuerySchema, heldDecisionSchema, type AdminApplicantDetail, type AdminApplicantsPage, type AdminCompanyDetail, type AdminCompanyPage } from '@radar/contracts';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { AccessModule } from '../access/access.module.js';
import { RequireCapability } from '../access/capability.guard.js';
import { AdmissionModule } from '../admission/admission.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { ProgramsModule } from '../programs/programs.module.js';
import { AdmissionDecisionsService } from './admission-decisions.service.js';
import { CompaniesAdminService } from './companies-admin.service.js';
import { CompaniesModule } from './companies.service.js';
import { CompaniesReportSource } from './report-source.js';
import { CompaniesDashboardWidgets } from './dashboard-widget.js';

/** Admin › Companies. Reading needs companies.view (the nav item); tagging coaches needs companies.manage. */
@Controller('admin/companies')
@RequireCapability('admin.companies')
export class CompaniesAdminController {
  constructor(private readonly companies: CompaniesAdminService) {}

  @Get()
  list(@Query({ schema: companyQuerySchema }) query: z.output<typeof companyQuerySchema>): Promise<AdminCompanyPage> {
    return this.companies.list(query);
  }

  @Get(':id')
  detail(@Param('id', ParseUUIDPipe) id: string): Promise<AdminCompanyDetail> {
    return this.companies.detail(id);
  }

  @Put('enrollments/:enrollmentId/coaches')
  coaches(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('enrollmentId', ParseUUIDPipe) id: string, @Body({ schema: coachTagsSchema }) body: z.output<typeof coachTagsSchema>) {
    return this.companies.setCoaches({ id: user.id, ip: clientIp(req) }, id, body);
  }

  @Post('enrollments/:enrollmentId/graduate')
  @HttpCode(200)
  graduate(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('enrollmentId', ParseUUIDPipe) id: string, @Body({ schema: graduateSchema }) body: z.output<typeof graduateSchema>) {
    return this.companies.graduate({ id: user.id, ip: clientIp(req) }, id, body);
  }
}

/**
 * Admin › Programs › Applicants (P-41). Reading needs programs.view (the programs nav item); decisions need
 * programs.manage, checked in the service.
 */
@Controller('admin/programs/:id/applicants')
@RequireCapability('admin.programs')
export class ProgramApplicantsController {
  constructor(private readonly decisions: AdmissionDecisionsService) {}

  @Get()
  list(@Param('id', ParseUUIDPipe) id: string, @Query({ schema: applicantQuerySchema }) query: z.output<typeof applicantQuerySchema>): Promise<AdminApplicantsPage> {
    return this.decisions.list(id, query);
  }

  @Get(':applicationId')
  detail(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string, @Param('applicationId', ParseUUIDPipe) applicationId: string): Promise<AdminApplicantDetail> {
    return this.decisions.detail(user.id, id, applicationId);
  }

  @Get(':applicationId/files/:fileId')
  async file(@Param('id', ParseUUIDPipe) id: string, @Param('applicationId', ParseUUIDPipe) applicationId: string, @Param('fileId', ParseUUIDPipe) fileId: string, @Res({ passthrough: true }) res: Response): Promise<StreamableFile> {
    const f = await this.decisions.file(id, applicationId, fileId);
    res.setHeader('Content-Type', f.mime);
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(f.meta.name)}`);
    res.setHeader('Content-Length', String(f.meta.size));
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return new StreamableFile(f.stream);
  }

  @Post(':applicationId/held')
  @HttpCode(200)
  held(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Param('applicationId', ParseUUIDPipe) applicationId: string, @Body({ schema: heldDecisionSchema }) body: z.output<typeof heldDecisionSchema>) {
    return this.decisions.held({ id: user.id, ip: clientIp(req) }, id, applicationId, body);
  }

  @Post(':applicationId/close-council')
  @HttpCode(200)
  closeCouncil(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Param('applicationId', ParseUUIDPipe) applicationId: string, @Body({ schema: closeCouncilSchema }) body: z.output<typeof closeCouncilSchema>) {
    return this.decisions.closeCouncil({ id: user.id, ip: clientIp(req) }, id, applicationId, body.note);
  }

  @Post(':applicationId/announce')
  @HttpCode(200)
  announce(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Param('applicationId', ParseUUIDPipe) applicationId: string, @Body({ schema: announceSchema }) body: z.output<typeof announceSchema>) {
    return this.decisions.announce({ id: user.id, ip: clientIp(req) }, id, applicationId, body);
  }
}

/** Separate from CompaniesModule, which identity imports, so this one can use identity without a cycle. */
@Module({
  imports: [AccessModule, IdentityModule, ProgramsModule, AdmissionModule, CompaniesModule],
  controllers: [CompaniesAdminController, ProgramApplicantsController],
  providers: [CompaniesAdminService, AdmissionDecisionsService, CompaniesReportSource, CompaniesDashboardWidgets],
})
export class CompaniesAdminModule {}
