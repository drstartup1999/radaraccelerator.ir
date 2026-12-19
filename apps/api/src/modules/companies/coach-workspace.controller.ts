import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, Req, Res, StreamableFile } from '@nestjs/common';
import {
  coachAdmissionQuerySchema,
  conditionReviewSchema,
  coachCompanyQuerySchema,
  createInfoRequestSchema,
  discardEvaluationSchema,
  noteSchema,
  saveEvaluationSchema,
  startEvaluationSchema,
  submitEvaluationSchema,
  type CoachAdmissionPage,
  type CoachAdmissionView,
  type CoachCompanyDetail,
  type CoachCompanyPage,
  type CoachDashboard,
  type CompanyNote,
  type EvaluationDetail,
  type PersonalNote,
} from '@radar/contracts';
import type { Response } from 'express';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { RequireCapability } from '../access/capability.guard.js';
import { CoachAdmissionService } from './coach-admission.service.js';
import { CoachWorkspaceService } from './coach-workspace.service.js';

const actor = (user: SessionUser, req: RadarRequest) => ({ id: user.id, ip: clientIp(req) });

/** Coach workspace › Dashboard and personal quick notes (Coach spec §3.1). */
@Controller('coach')
export class CoachDashboardController {
  constructor(private readonly coach: CoachWorkspaceService) {}

  @RequireCapability('coach.dashboard')
  @Get('dashboard')
  dashboard(@CurrentUser() user: SessionUser): Promise<CoachDashboard> {
    return this.coach.dashboard(user.id);
  }

  @RequireCapability('coach.dashboard')
  @Post('notes')
  addNote(@CurrentUser() user: SessionUser, @Body({ schema: noteSchema }) body: z.output<typeof noteSchema>): Promise<PersonalNote[]> {
    return this.coach.addNote(user.id, body.body);
  }

  @RequireCapability('coach.dashboard')
  @Put('notes/:id')
  updateNote(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: noteSchema }) body: z.output<typeof noteSchema>): Promise<PersonalNote[]> {
    return this.coach.updateNote(user.id, id, body.body);
  }

  @RequireCapability('coach.dashboard')
  @Delete('notes/:id')
  removeNote(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<PersonalNote[]> {
    return this.coach.removeNote(user.id, id);
  }
}

/** Coach workspace › Companies & Profiles (Coach spec §3.2). */
@Controller('coach/companies')
export class CoachCompaniesController {
  constructor(private readonly coach: CoachWorkspaceService) {}

  @RequireCapability('coach.companies')
  @Get()
  list(@CurrentUser() user: SessionUser, @Query({ schema: coachCompanyQuerySchema }) query: z.output<typeof coachCompanyQuerySchema>): Promise<CoachCompanyPage> {
    return this.coach.list(user.id, query);
  }

  @RequireCapability('coach.companies')
  @Get(':id')
  detail(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<CoachCompanyDetail> {
    return this.coach.detail(user.id, id);
  }

  @RequireCapability('coach.companies')
  @Post(':id/notes')
  addNote(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: noteSchema }) body: z.output<typeof noteSchema>): Promise<CompanyNote[]> {
    return this.coach.addCompanyNote(actor(user, req), id, body.body);
  }

  @RequireCapability('coach.companies')
  @Delete(':id/notes/:noteId')
  removeNote(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Param('noteId', ParseUUIDPipe) noteId: string): Promise<CompanyNote[]> {
    return this.coach.removeCompanyNote(actor(user, req), id, noteId);
  }

  @RequireCapability('coach.companies')
  @Get(':id/files/:fileId')
  async download(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string, @Param('fileId', ParseUUIDPipe) fileId: string, @Res({ passthrough: true }) res: Response): Promise<StreamableFile> {
    const f = await this.coach.download(user.id, id, fileId);
    res.setHeader('Content-Type', f.mime);
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(f.meta.name)}`);
    res.setHeader('Content-Length', String(f.meta.size));
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return new StreamableFile(f.stream);
  }
}

/** Coach workspace › Admission & Evaluation (Coach spec §3.3, P-38). */
@Controller('coach/admission')
export class CoachAdmissionController {
  constructor(private readonly admission: CoachAdmissionService) {}

  @RequireCapability('coach.admission')
  @Get()
  page(@CurrentUser() user: SessionUser, @Query({ schema: coachAdmissionQuerySchema }) query: z.output<typeof coachAdmissionQuerySchema>): Promise<CoachAdmissionPage> {
    return this.admission.page(user.id, query);
  }

  /** Starts the coach's evaluation of the application's current stage (or returns the existing one). */
  @RequireCapability('coach.admission')
  @Post('applications/:id/evaluations')
  start(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: startEvaluationSchema }) body: z.output<typeof startEvaluationSchema>): Promise<{ id: string }> {
    return this.admission.start(actor(user, req), id, body.stage);
  }

  @RequireCapability('coach.admission')
  @Post('applications/:id/conditions/:conditionId/review')
  @HttpCode(200)
  reviewCondition(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Param('conditionId', ParseUUIDPipe) conditionId: string, @Body({ schema: conditionReviewSchema }) body: z.output<typeof conditionReviewSchema>): Promise<CoachAdmissionView | null> {
    return this.admission.reviewCondition(actor(user, req), id, conditionId, body);
  }

  @RequireCapability('coach.admission')
  @Post('applications/:id/requests')
  request(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: createInfoRequestSchema }) body: z.output<typeof createInfoRequestSchema>): Promise<CoachAdmissionView | null> {
    return this.admission.request(actor(user, req), id, body.body);
  }

  @RequireCapability('coach.admission')
  @Post('applications/:id/requests/:requestId/close')
  closeRequest(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Param('requestId', ParseUUIDPipe) requestId: string): Promise<CoachAdmissionView | null> {
    return this.admission.closeRequest(actor(user, req), id, requestId);
  }

  @RequireCapability('coach.admission')
  @Get('evaluations/:id')
  evaluation(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<EvaluationDetail> {
    return this.admission.detail(user.id, id);
  }

  @RequireCapability('coach.admission')
  @Put('evaluations/:id')
  save(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: saveEvaluationSchema }) body: z.output<typeof saveEvaluationSchema>): Promise<{ updatedAt: string }> {
    return this.admission.save(actor(user, req), id, body);
  }

  @RequireCapability('coach.admission')
  @Post('evaluations/:id/submit')
  submit(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: submitEvaluationSchema }) body: z.output<typeof submitEvaluationSchema>): Promise<EvaluationDetail> {
    return this.admission.submit(actor(user, req), id, body.expectedUpdatedAt);
  }

  @RequireCapability('coach.admission')
  @Post('evaluations/:id/discard')
  discard(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: discardEvaluationSchema }) body: z.output<typeof discardEvaluationSchema>): Promise<{ companyId: string }> {
    return this.admission.discard(actor(user, req), id, body.expectedUpdatedAt);
  }
}
