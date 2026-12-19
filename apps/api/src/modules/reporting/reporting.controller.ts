import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, Req, Res, StreamableFile } from '@nestjs/common';
import { z as zod } from 'zod';
import type { Response } from 'express';
import { auditQuerySchema, importCommitSchema, importMappingSchema, importUploadQuerySchema, reportRunQuerySchema, type DataCenterView, type ImportJobView, savedReportSchema, savedReportUpdateSchema, type AuditPage, type ReportBuilderHome, type ReportResult, type SystemStatusView } from '@radar/contracts';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { RequireCapability } from '../access/capability.guard.js';
import { ActivityService } from './activity.service.js';
import { DataImportService } from './data-import.service.js';
import { ReportBuilderService } from './report-builder.service.js';
import { SystemStatusService } from './system-status.service.js';

const exportQuerySchema = reportRunQuerySchema.extend({ format: zod.enum(['csv', 'xlsx']).default('csv') });
const rawBody = (req: RadarRequest) => {
  const body = (req as unknown as { body: unknown }).body;
  if (!Buffer.isBuffer(body)) throw new BadRequestException({ statusCode: 400, message: 'فایل دریافت نشد.' });
  return body;
};
const actor = (user: SessionUser, req: RadarRequest) => ({ id: user.id, ip: clientIp(req) });

/** Admin › Reports & System Administration (Admin §10). */
@Controller('admin/reports')
@RequireCapability('admin.reports')
export class ReportingController {
  constructor(
    private readonly activity: ActivityService,
    private readonly builder: ReportBuilderService,
    private readonly imports: DataImportService,
    private readonly system: SystemStatusService,
  ) {}

  /** System settings and integrations (7.3f, P-68): read-only status, secrets by name and presence only. */
  @Get('system')
  async systemStatus(@CurrentUser() user: SessionUser): Promise<SystemStatusView> {
    return this.system.view(user.id);
  }

  @Get('activity')
  async activityLog(@CurrentUser() user: SessionUser, @Query({ schema: auditQuerySchema }) q: z.output<typeof auditQuerySchema>): Promise<AuditPage> {
    return this.activity.page(user.id, q);
  }

  // ─── Report builder (7.3b, P-63) ──────────────────────────────────────────

  @Get('builder')
  async builderHome(@CurrentUser() user: SessionUser): Promise<ReportBuilderHome> {
    return this.builder.home(user.id);
  }

  @Get('builder/run')
  async run(@CurrentUser() user: SessionUser, @Query({ schema: reportRunQuerySchema }) q: z.output<typeof reportRunQuerySchema>): Promise<ReportResult> {
    return this.builder.run(user.id, q.r, q.page);
  }

  /** CSV (UTF-8 with BOM) of every matching row; needs reports.export and the source's export permission. */
  @Get('builder/export')
  async export(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Res({ passthrough: true }) res: Response, @Query({ schema: exportQuerySchema }) q: z.output<typeof exportQuerySchema>): Promise<string | StreamableFile> {
    const file = await this.builder.export(actor(user, req), q.r, q.format);
    res.setHeader('Content-Type', file.mime);
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return typeof file.body === 'string' ? file.body : new StreamableFile(file.body);
  }

  @Post('saved')
  async save(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: savedReportSchema }) body: z.output<typeof savedReportSchema>): Promise<{ id: string }> {
    return this.builder.create(actor(user, req), body);
  }

  @Put('saved/:id')
  async update(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: savedReportUpdateSchema }) body: z.output<typeof savedReportUpdateSchema>): Promise<{ id: string }> {
    return this.builder.update(actor(user, req), id, body);
  }

  @Delete('saved/:id')
  @HttpCode(204)
  async remove(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.builder.remove(actor(user, req), id);
  }

  // ─── Import and export (7.3c, P-64) ───────────────────────────────────────

  @Get('data')
  async dataCenter(@CurrentUser() user: SessionUser): Promise<DataCenterView> {
    return this.imports.center(user.id);
  }

  @Get('imports/template')
  async template(@CurrentUser() user: SessionUser, @Res({ passthrough: true }) res: Response, @Query({ schema: importUploadQuerySchema.pick({ target: true }) }) q: { target: string }): Promise<string> {
    const file = await this.imports.template(user.id, q.target);
    csvHeaders(res, file.filename);
    return file.body;
  }

  /** Raw file body (application/octet-stream); target and file name in the query string. */
  @Post('imports')
  async upload(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Query({ schema: importUploadQuerySchema }) q: z.output<typeof importUploadQuerySchema>): Promise<ImportJobView> {
    return this.imports.upload(actor(user, req), q.target, q.name, rawBody(req));
  }

  @Get('imports/:id')
  async importJob(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<ImportJobView> {
    return this.imports.detail(user.id, id);
  }

  @Put('imports/:id/mapping')
  async mapping(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: importMappingSchema }) body: z.output<typeof importMappingSchema>): Promise<ImportJobView> {
    return this.imports.map(actor(user, req), id, body);
  }

  @Post('imports/:id/commit')
  @HttpCode(200)
  async commit(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: importCommitSchema }) body: z.output<typeof importCommitSchema>): Promise<ImportJobView> {
    return this.imports.commit(actor(user, req), id, body.version);
  }

  @Post('imports/:id/cancel')
  @HttpCode(200)
  async cancel(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: importCommitSchema }) body: z.output<typeof importCommitSchema>): Promise<ImportJobView> {
    return this.imports.cancel(actor(user, req), id, body.version);
  }

  @Get('imports/:id/problems')
  async problems(@CurrentUser() user: SessionUser, @Res({ passthrough: true }) res: Response, @Param('id', ParseUUIDPipe) id: string): Promise<string> {
    const file = await this.imports.problemsCsv(user.id, id);
    csvHeaders(res, file.filename);
    return file.body;
  }
}

function csvHeaders(res: Response, filename: string) {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}
