import { BadRequestException, Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, Req, Res, StreamableFile } from '@nestjs/common';
import { reportReviewSchema, reportSaveSchema, type CompanyReportDetail, type CompanyReportsView, type FileMeta, type StaffReportDetail, type StaffReportsView } from '@radar/contracts';
import type { Response } from 'express';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { RequireCapability } from '../access/capability.guard.js';
import { CompanyReportsService } from './reports.service.js';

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

/** Coach workspace › Monitoring & Progress › reports of one company (Coach spec §3.4 D, P-44). `:key` = activity~due day. */
@Controller('coach/monitoring/:companyId/reports')
@RequireCapability('coach.monitoring')
export class CoachReportsController {
  constructor(private readonly reports: CompanyReportsService) {}

  @Get()
  list(@CurrentUser() user: SessionUser, @Param('companyId', ParseUUIDPipe) companyId: string): Promise<StaffReportsView> {
    return this.reports.staffList(user.id, companyId);
  }

  @Get(':key')
  detail(@CurrentUser() user: SessionUser, @Param('companyId', ParseUUIDPipe) companyId: string, @Param('key') key: string): Promise<StaffReportDetail> {
    return this.reports.staffDetail(user.id, companyId, key);
  }

  @Post(':key/review')
  @HttpCode(200)
  review(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('companyId', ParseUUIDPipe) companyId: string, @Param('key') key: string, @Body({ schema: reportReviewSchema }) body: z.output<typeof reportReviewSchema>): Promise<StaffReportDetail> {
    return this.reports.review(actor(user, req), companyId, key, body);
  }

  @Get(':key/files/:fileId')
  async file(@CurrentUser() user: SessionUser, @Param('companyId', ParseUUIDPipe) companyId: string, @Param('key') key: string, @Param('fileId', ParseUUIDPipe) fileId: string, @Res({ passthrough: true }) res: Response) {
    return sendFile(res, await this.reports.staffFile(user.id, companyId, key, fileId));
  }
}

/** Company workspace › «وظایف و گزارش‌دهی» › periodic reports (Company spec §13.4 B, P-44). Files download through /workspace/company/files. */
@Controller('workspace/company/reports')
export class CompanyReportsController {
  constructor(private readonly reports: CompanyReportsService) {}

  @RequireCapability('company.tasks', 'archived')
  @Get()
  list(@CurrentUser() user: SessionUser): Promise<CompanyReportsView> {
    return this.reports.companyList(user.id);
  }

  @RequireCapability('company.tasks', 'archived')
  @Get(':key')
  detail(@CurrentUser() user: SessionUser, @Param('key') key: string): Promise<CompanyReportDetail> {
    return this.reports.companyDetail(user.id, key);
  }

  /** Saves the draft. */
  @RequireCapability('company.tasks')
  @Put(':key')
  save(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('key') key: string, @Body({ schema: reportSaveSchema }) body: z.output<typeof reportSaveSchema>): Promise<CompanyReportDetail> {
    return this.reports.save(actor(user, req), key, body);
  }

  /** Raw file body (application/octet-stream); the question and file name come in the query string. */
  @RequireCapability('company.tasks')
  @Post(':key/files')
  upload(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('key') key: string, @Query('field') field: string, @Query('name') name: string): Promise<FileMeta> {
    return this.reports.uploadFile(actor(user, req), key, { field: String(field ?? ''), name: String(name ?? 'file'), body: rawBody(req) });
  }

  @RequireCapability('company.tasks')
  @Post(':key/submit')
  @HttpCode(200)
  submit(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('key') key: string, @Body({ schema: reportSaveSchema }) body: z.output<typeof reportSaveSchema>): Promise<CompanyReportDetail> {
    return this.reports.submit(actor(user, req), key, body);
  }
}
