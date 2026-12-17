import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put, Query, Req, Res, StreamableFile } from '@nestjs/common';
import { coachCompanyQuerySchema, noteSchema, type CoachCompanyDetail, type CoachCompanyPage, type CoachDashboard, type CompanyNote, type PersonalNote } from '@radar/contracts';
import type { Response } from 'express';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { RequireCapability } from '../access/capability.guard.js';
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
