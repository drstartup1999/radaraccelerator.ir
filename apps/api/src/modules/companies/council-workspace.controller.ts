import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, Query, Req, Res, StreamableFile } from '@nestjs/common';
import {
  councilQuerySchema,
  discardEvaluationSchema,
  saveEvaluationSchema,
  submitEvaluationSchema,
  type CouncilAdmissionPage,
  type CouncilApplicantDetail,
  type CouncilDashboard,
  type EvaluationDetail,
} from '@radar/contracts';
import type { Response } from 'express';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { RequireCapability } from '../access/capability.guard.js';
import { CouncilWorkspaceService } from './council-workspace.service.js';

const actor = (user: SessionUser, req: RadarRequest) => ({ id: user.id, ip: clientIp(req) });

/** Strategic Council workspace › Dashboard (Council spec §3.1). */
@Controller('council')
export class CouncilDashboardController {
  constructor(private readonly council: CouncilWorkspaceService) {}

  @RequireCapability('council.dashboard')
  @Get('dashboard')
  dashboard(@CurrentUser() user: SessionUser): Promise<CouncilDashboard> {
    return this.council.dashboard(user.id);
  }
}

/** Strategic Council workspace › Admission & Applicant Evaluation (Council spec §3.2, P-40). */
@Controller('council/admission')
export class CouncilAdmissionController {
  constructor(private readonly council: CouncilWorkspaceService) {}

  @RequireCapability('council.admission')
  @Get()
  page(@CurrentUser() user: SessionUser, @Query({ schema: councilQuerySchema }) query: z.output<typeof councilQuerySchema>): Promise<CouncilAdmissionPage> {
    return this.council.page(user.id, query);
  }

  @RequireCapability('council.admission')
  @Get('applications/:id')
  detail(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<CouncilApplicantDetail> {
    return this.council.detail(user.id, id);
  }

  /** Starts the member's own evaluation (or returns it). */
  @RequireCapability('council.admission')
  @Post('applications/:id/evaluation')
  start(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string): Promise<{ id: string }> {
    return this.council.start(actor(user, req), id);
  }

  @RequireCapability('council.admission')
  @Get('applications/:id/files/:fileId')
  async file(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string, @Param('fileId', ParseUUIDPipe) fileId: string, @Res({ passthrough: true }) res: Response): Promise<StreamableFile> {
    const f = await this.council.file(user.id, id, fileId);
    res.setHeader('Content-Type', f.mime);
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(f.meta.name)}`);
    res.setHeader('Content-Length', String(f.meta.size));
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return new StreamableFile(f.stream);
  }

  @RequireCapability('council.admission')
  @Get('evaluations/:id')
  evaluation(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<EvaluationDetail> {
    return this.council.evaluation(user.id, id);
  }

  @RequireCapability('council.admission')
  @Put('evaluations/:id')
  save(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: saveEvaluationSchema }) body: z.output<typeof saveEvaluationSchema>): Promise<{ updatedAt: string }> {
    return this.council.save(actor(user, req), id, body);
  }

  @RequireCapability('council.admission')
  @Post('evaluations/:id/submit')
  submit(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: submitEvaluationSchema }) body: z.output<typeof submitEvaluationSchema>): Promise<EvaluationDetail> {
    return this.council.submit(actor(user, req), id, body.expectedUpdatedAt);
  }

  @RequireCapability('council.admission')
  @Post('evaluations/:id/discard')
  discard(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: discardEvaluationSchema }) body: z.output<typeof discardEvaluationSchema>): Promise<{ applicationId: string }> {
    return this.council.discard(actor(user, req), id, body.expectedUpdatedAt);
  }
}
