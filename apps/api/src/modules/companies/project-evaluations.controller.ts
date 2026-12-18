import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, Req } from '@nestjs/common';
import {
  projectEvaluationCancelSchema,
  projectEvaluationCloseSchema,
  projectEvaluationFormSchema,
  projectEvaluationQuerySchema,
  projectEvaluationRequestSchema,
  projectReviewSaveSchema,
  projectReviewSubmitSchema,
  type CoachProjectEvaluationsView,
  type ProgramProjectEvaluationsView,
  type ProjectEvaluationDetail,
  type ProjectEvaluationsPage,
  type ProjectReviewView,
} from '@radar/contracts';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { ProjectEvaluationService } from '../acceleration/project-evaluation.service.js';
import { RequireCapability } from '../access/capability.guard.js';
import { ProjectEvaluationsWorkspaceService } from './project-evaluations.service.js';

const actor = (user: SessionUser, req: RadarRequest) => ({ id: user.id, ip: clientIp(req) });

/** Coach › Monitoring & Progress › one company › project evaluations: ask the council once a milestone or project is done (Council §3.3, P-54). */
@Controller('coach/monitoring/:companyId/evaluations')
@RequireCapability('coach.monitoring')
export class CoachProjectEvaluationsController {
  constructor(private readonly service: ProjectEvaluationsWorkspaceService) {}

  @Get()
  view(@CurrentUser() user: SessionUser, @Param('companyId', ParseUUIDPipe) companyId: string): Promise<CoachProjectEvaluationsView> {
    return this.service.coachView(user.id, companyId);
  }

  @Post()
  request(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('companyId', ParseUUIDPipe) companyId: string, @Body({ schema: projectEvaluationRequestSchema }) body: z.output<typeof projectEvaluationRequestSchema>): Promise<{ id: string }> {
    return this.service.coachRequest(actor(user, req), companyId, body);
  }

  @Get(':id')
  detail(@CurrentUser() user: SessionUser, @Param('companyId', ParseUUIDPipe) companyId: string, @Param('id', ParseUUIDPipe) id: string): Promise<ProjectEvaluationDetail> {
    return this.service.coachDetail(user.id, companyId, id);
  }

  @Post(':id/cancel')
  @HttpCode(204)
  cancel(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('companyId', ParseUUIDPipe) companyId: string, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: projectEvaluationCancelSchema }) body: z.output<typeof projectEvaluationCancelSchema>): Promise<void> {
    return this.service.coachCancel(actor(user, req), companyId, id, body.reason, body.expectedUpdatedAt);
  }
}

/** Strategic Council › Project & Performance Evaluation (Council §3.3, P-54): queue, file, each member's own review. */
@Controller('council/projects')
@RequireCapability('council.projects')
export class CouncilProjectsController {
  constructor(
    private readonly service: ProjectEvaluationsWorkspaceService,
    private readonly evaluations: ProjectEvaluationService,
  ) {}

  @Get()
  page(@CurrentUser() user: SessionUser, @Query({ schema: projectEvaluationQuerySchema }) q: z.output<typeof projectEvaluationQuerySchema>): Promise<ProjectEvaluationsPage> {
    return this.service.councilPage(user.id, q);
  }

  @Get('reviews/:id')
  review(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<ProjectReviewView> {
    return this.service.councilReview(user.id, id);
  }

  @Put('reviews/:id')
  async save(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: projectReviewSaveSchema }) body: z.output<typeof projectReviewSaveSchema>): Promise<{ updatedAt: string }> {
    const r = await this.evaluations.save(actor(user, req), id, body);
    return { updatedAt: r.updatedAt.toISOString() };
  }

  @Post('reviews/:id/submit')
  @HttpCode(204)
  submit(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: projectReviewSubmitSchema }) body: z.output<typeof projectReviewSubmitSchema>): Promise<void> {
    return this.evaluations.submit(actor(user, req), id, body.expectedUpdatedAt);
  }

  @Post('reviews/:id/discard')
  @HttpCode(204)
  discard(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: projectReviewSubmitSchema }) body: z.output<typeof projectReviewSubmitSchema>): Promise<void> {
    return this.evaluations.discard(actor(user, req), id, body.expectedUpdatedAt);
  }

  @Get(':id')
  detail(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<ProjectEvaluationDetail> {
    return this.service.councilDetail(user.id, id);
  }

  /** Starts the member's own review (or returns it). */
  @Post(':id/review')
  start(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string): Promise<{ id: string }> {
    return this.service.councilStart(actor(user, req), id);
  }
}

/** Admin › Programs › project evaluation form and requests (Council §3.3 "defined by the admin", P-54). Reads need programs.view, writes programs.manage. */
@Controller('admin/programs/:programId/evaluations')
@RequireCapability('admin.programs')
export class ProgramProjectEvaluationsController {
  constructor(private readonly service: ProjectEvaluationsWorkspaceService) {}

  @Get()
  view(@CurrentUser() user: SessionUser, @Param('programId', ParseUUIDPipe) programId: string): Promise<ProgramProjectEvaluationsView> {
    return this.service.adminProgram(user.id, programId);
  }

  @Put('form')
  setForm(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('programId', ParseUUIDPipe) programId: string, @Body({ schema: projectEvaluationFormSchema }) body: z.output<typeof projectEvaluationFormSchema>): Promise<ProgramProjectEvaluationsView> {
    return this.service.adminSetForm(actor(user, req), programId, body.formVersionId);
  }

  @Get(':id')
  detail(@CurrentUser() user: SessionUser, @Param('programId', ParseUUIDPipe) programId: string, @Param('id', ParseUUIDPipe) id: string): Promise<ProjectEvaluationDetail> {
    return this.service.adminDetail(user.id, programId, id);
  }

  @Post(':id/cancel')
  @HttpCode(204)
  cancel(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('programId', ParseUUIDPipe) programId: string, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: projectEvaluationCancelSchema }) body: z.output<typeof projectEvaluationCancelSchema>): Promise<void> {
    return this.service.adminCancel(actor(user, req), programId, id, body.reason, body.expectedUpdatedAt);
  }

  @Post(':id/close')
  @HttpCode(204)
  close(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('programId', ParseUUIDPipe) programId: string, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: projectEvaluationCloseSchema }) body: z.output<typeof projectEvaluationCloseSchema>): Promise<void> {
    return this.service.adminClose(actor(user, req), programId, id, body.reason, body.expectedUpdatedAt);
  }
}
