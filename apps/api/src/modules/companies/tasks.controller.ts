import { BadRequestException, Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, Req, Res, StreamableFile } from '@nestjs/common';
import {
  taskCloseSchema,
  taskCreateSchema,
  taskReviewSchema,
  taskSubmitSchema,
  taskUpdateSchema,
  type CompanyTaskDetail,
  type CompanyTasksView,
  type FileMeta,
  type StaffTaskDetail,
  type StaffTasksView,
} from '@radar/contracts';
import type { Response } from 'express';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { RequireCapability } from '../access/capability.guard.js';
import { CompanyTasksService } from './tasks.service.js';

const actor = (user: SessionUser, req: RadarRequest) => ({ id: user.id, ip: clientIp(req) });
const rawBody = (req: RadarRequest) => {
  const body = (req as unknown as { body: unknown }).body;
  if (!Buffer.isBuffer(body)) throw new BadRequestException({ message: 'فایل دریافت نشد.', code: 'empty' });
  return body;
};
const sendFile = (res: Response, f: { meta: FileMeta; mime: string; stream: NodeJS.ReadableStream }) => {
  res.setHeader('Content-Type', f.mime);
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(f.meta.name)}`);
  res.setHeader('Content-Length', String(f.meta.size));
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return new StreamableFile(f.stream as never);
};

/** Coach workspace › Monitoring & Progress › tasks of one company (Coach spec §3.4 C, P-43). */
@Controller('coach/monitoring/:companyId/tasks')
@RequireCapability('coach.monitoring')
export class CoachTasksController {
  constructor(private readonly tasks: CompanyTasksService) {}

  @Get()
  list(@CurrentUser() user: SessionUser, @Param('companyId', ParseUUIDPipe) companyId: string): Promise<StaffTasksView> {
    return this.tasks.staffList(user.id, companyId);
  }

  @Post()
  create(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('companyId', ParseUUIDPipe) companyId: string, @Body({ schema: taskCreateSchema }) body: z.output<typeof taskCreateSchema>): Promise<StaffTaskDetail> {
    return this.tasks.create(actor(user, req), companyId, body);
  }

  /** Raw file body (application/octet-stream); the file name comes in the query string. */
  @Post('files')
  upload(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('companyId', ParseUUIDPipe) companyId: string, @Query('name') name: string): Promise<FileMeta> {
    return this.tasks.uploadResource(actor(user, req), companyId, { name: String(name ?? 'file'), body: rawBody(req) });
  }

  @Get(':taskId')
  detail(@CurrentUser() user: SessionUser, @Param('companyId', ParseUUIDPipe) companyId: string, @Param('taskId', ParseUUIDPipe) taskId: string): Promise<StaffTaskDetail> {
    return this.tasks.staffDetail(user.id, companyId, taskId);
  }

  @Put(':taskId')
  update(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('companyId', ParseUUIDPipe) companyId: string, @Param('taskId', ParseUUIDPipe) taskId: string, @Body({ schema: taskUpdateSchema }) body: z.output<typeof taskUpdateSchema>): Promise<StaffTaskDetail> {
    return this.tasks.update(actor(user, req), companyId, taskId, body);
  }

  @Post(':taskId/review')
  @HttpCode(200)
  review(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('companyId', ParseUUIDPipe) companyId: string, @Param('taskId', ParseUUIDPipe) taskId: string, @Body({ schema: taskReviewSchema }) body: z.output<typeof taskReviewSchema>): Promise<StaffTaskDetail> {
    return this.tasks.review(actor(user, req), companyId, taskId, body);
  }

  @Post(':taskId/complete')
  @HttpCode(200)
  complete(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('companyId', ParseUUIDPipe) companyId: string, @Param('taskId', ParseUUIDPipe) taskId: string, @Body({ schema: taskCloseSchema }) body: z.output<typeof taskCloseSchema>): Promise<StaffTaskDetail> {
    return this.tasks.close(actor(user, req), companyId, taskId, 'done', body.reason);
  }

  @Post(':taskId/cancel')
  @HttpCode(200)
  cancel(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('companyId', ParseUUIDPipe) companyId: string, @Param('taskId', ParseUUIDPipe) taskId: string, @Body({ schema: taskCloseSchema }) body: z.output<typeof taskCloseSchema>): Promise<StaffTaskDetail> {
    return this.tasks.close(actor(user, req), companyId, taskId, 'cancelled', body.reason);
  }

  @Get(':taskId/files/:fileId')
  async download(@CurrentUser() user: SessionUser, @Param('companyId', ParseUUIDPipe) companyId: string, @Param('taskId', ParseUUIDPipe) taskId: string, @Param('fileId', ParseUUIDPipe) fileId: string, @Res({ passthrough: true }) res: Response): Promise<StreamableFile> {
    return sendFile(res, await this.tasks.staffFile(user.id, companyId, taskId, fileId));
  }
}

/** Company workspace › «وظایف و گزارش‌دهی» (Company spec §13.4, P-43). Files download through /workspace/company/files. */
@Controller('workspace/company/tasks')
export class CompanyTasksController {
  constructor(private readonly tasks: CompanyTasksService) {}

  @RequireCapability('company.tasks', 'archived')
  @Get()
  list(@CurrentUser() user: SessionUser): Promise<CompanyTasksView> {
    return this.tasks.companyList(user.id);
  }

  @RequireCapability('company.tasks', 'archived')
  @Get(':id')
  detail(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<CompanyTaskDetail> {
    return this.tasks.companyDetail(user.id, id);
  }

  /** Raw file body (application/octet-stream); the file name comes in the query string. */
  @RequireCapability('company.tasks')
  @Post(':id/files')
  upload(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Query('name') name: string): Promise<FileMeta> {
    return this.tasks.uploadSubmissionFile(actor(user, req), id, { name: String(name ?? 'file'), body: rawBody(req) });
  }

  @RequireCapability('company.tasks')
  @Post(':id/submit')
  @HttpCode(200)
  submit(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: taskSubmitSchema }) body: z.output<typeof taskSubmitSchema>): Promise<CompanyTaskDetail> {
    return this.tasks.submit(actor(user, req), id, body);
  }
}
