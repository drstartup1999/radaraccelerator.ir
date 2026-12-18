import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, Query, Req, Res, StreamableFile } from '@nestjs/common';
import {
  discardEvaluationSchema,
  mentorEvaluationQuerySchema,
  saveEvaluationSchema,
  startEvaluationSchema,
  submitEvaluationSchema,
  type EvaluationDetail,
  type MentorDashboard,
  type MentorEvaluationsPage,
} from '@radar/contracts';
import type { Response } from 'express';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { RequireCapability } from '../access/capability.guard.js';
import { MentorEvaluationsService } from './mentor-evaluations.service.js';

const actor = (user: SessionUser, req: RadarRequest) => ({ id: user.id, ip: clientIp(req) });

/** Mentor & evaluator workspace › Dashboard (Mentor spec §3.1). */
@Controller('mentor')
export class MentorDashboardController {
  constructor(private readonly mentor: MentorEvaluationsService) {}

  @RequireCapability('mentor.dashboard')
  @Get('dashboard')
  dashboard(@CurrentUser() user: SessionUser): Promise<MentorDashboard> {
    return this.mentor.dashboard(user.id);
  }
}

/** Mentor & evaluator workspace › Evaluations & Reports (Mentor spec §3.4, P-39). */
@Controller('mentor/evaluations')
export class MentorEvaluationsController {
  constructor(private readonly mentor: MentorEvaluationsService) {}

  @RequireCapability('mentor.evaluations')
  @Get()
  page(@CurrentUser() user: SessionUser, @Query({ schema: mentorEvaluationQuerySchema }) query: z.output<typeof mentorEvaluationQuerySchema>): Promise<MentorEvaluationsPage> {
    return this.mentor.page(user.id, query);
  }

  /** Starts the user's evaluation of the application's current stage (or returns their existing one). */
  @RequireCapability('mentor.evaluations')
  @Post('applications/:id')
  start(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: startEvaluationSchema }) body: z.output<typeof startEvaluationSchema>): Promise<{ id: string }> {
    return this.mentor.start(actor(user, req), id, body.stage);
  }

  @RequireCapability('mentor.evaluations')
  @Get('applications/:id/files/:fileId')
  async file(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string, @Param('fileId', ParseUUIDPipe) fileId: string, @Res({ passthrough: true }) res: Response): Promise<StreamableFile> {
    const f = await this.mentor.file(user.id, id, fileId);
    res.setHeader('Content-Type', f.mime);
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(f.meta.name)}`);
    res.setHeader('Content-Length', String(f.meta.size));
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return new StreamableFile(f.stream);
  }

  @RequireCapability('mentor.evaluations')
  @Get(':id')
  evaluation(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<EvaluationDetail> {
    return this.mentor.detail(user.id, id);
  }

  @RequireCapability('mentor.evaluations')
  @Put(':id')
  save(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: saveEvaluationSchema }) body: z.output<typeof saveEvaluationSchema>): Promise<{ updatedAt: string }> {
    return this.mentor.save(actor(user, req), id, body);
  }

  @RequireCapability('mentor.evaluations')
  @Post(':id/submit')
  submit(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: submitEvaluationSchema }) body: z.output<typeof submitEvaluationSchema>): Promise<EvaluationDetail> {
    return this.mentor.submit(actor(user, req), id, body.expectedUpdatedAt);
  }

  @RequireCapability('mentor.evaluations')
  @Post(':id/discard')
  discard(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: discardEvaluationSchema }) body: z.output<typeof discardEvaluationSchema>): Promise<{ ok: true }> {
    return this.mentor.discard(actor(user, req), id, body.expectedUpdatedAt);
  }
}
