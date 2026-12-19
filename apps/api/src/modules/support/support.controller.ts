import { BadRequestException, Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, Req, Res, StreamableFile } from '@nestjs/common';
import {
  adminTicketQuerySchema,
  staffReplySchema,
  ticketCloseSchema,
  ticketCreateSchema,
  ticketRateSchema,
  ticketReopenSchema,
  ticketReplySchema,
  ticketUpdateSchema,
  type AdminTicketsPage,
  type AdminTicketView,
  type CompanyTicketsView,
  type CompanyTicketView,
  type FileMeta,
  cannedResponseSchema,
  supportHoursSchema,
  supportReportQuerySchema,
  ticketCategoryMoveSchema,
  ticketCategorySchema,
  type CannedResponsesView,
  type SupportHoursView,
  type SupportReport,
  type TicketCategoriesView,
} from '@radar/contracts';
import type { Response } from 'express';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { RequireCapability } from '../access/capability.guard.js';
import { SupportDeskService } from './support-desk.service.js';
import { SupportReportsService } from './support-reports.service.js';
import { SupportService, type Actor } from './support.service.js';

const actor = (user: SessionUser, req: RadarRequest): Actor => ({ id: user.id, ip: clientIp(req) });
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

/**
 * Company › Help & support (Company §14 C; Ticketing §3; 7.2a, P-60). Every member of the company, at every
 * lifecycle level, sees and works all of the company's tickets.
 */
@Controller('workspace/company/support')
@RequireCapability('company.profile', 'archived')
export class CompanySupportController {
  constructor(private readonly support: SupportService) {}

  @Get()
  async list(@CurrentUser() user: SessionUser): Promise<CompanyTicketsView> {
    return this.support.companyList(await this.support.companyViewer(user.id));
  }

  @Post()
  async create(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: ticketCreateSchema }) body: z.output<typeof ticketCreateSchema>): Promise<CompanyTicketView> {
    return this.support.create(await this.support.companyViewer(user.id), actor(user, req), body);
  }

  /** Raw file body (application/octet-stream); the file name comes in the query string. */
  @Post('files')
  async upload(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Query('name') name: string): Promise<FileMeta> {
    const v = await this.support.companyViewer(user.id);
    return this.support.upload(actor(user, req), v.companyId, { name: String(name ?? 'file'), body: rawBody(req) });
  }

  @Get(':id')
  async detail(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<CompanyTicketView> {
    return this.support.companyDetail(await this.support.companyViewer(user.id), id);
  }

  @Post(':id/messages')
  @HttpCode(200)
  async reply(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: ticketReplySchema }) body: z.output<typeof ticketReplySchema>): Promise<CompanyTicketView> {
    const v = await this.support.companyViewer(user.id);
    await this.support.reply(v, actor(user, req), id, body);
    return this.support.companyDetail(v, id);
  }

  @Post(':id/close')
  @HttpCode(200)
  async close(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: ticketCloseSchema }) body: z.output<typeof ticketCloseSchema>): Promise<CompanyTicketView> {
    const v = await this.support.companyViewer(user.id);
    await this.support.close(v, actor(user, req), id, body.version);
    return this.support.companyDetail(v, id);
  }

  @Post(':id/reopen')
  @HttpCode(200)
  async reopen(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: ticketReopenSchema }) body: z.output<typeof ticketReopenSchema>): Promise<CompanyTicketView> {
    const v = await this.support.companyViewer(user.id);
    await this.support.reopen(v, actor(user, req), id, body.version);
    return this.support.companyDetail(v, id);
  }

  @Post(':id/rating')
  @HttpCode(200)
  async rate(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: ticketRateSchema }) body: z.output<typeof ticketRateSchema>): Promise<CompanyTicketView> {
    return this.support.rate(await this.support.companyViewer(user.id), actor(user, req), id, body);
  }

  @Get(':id/files/:fileId')
  async file(@CurrentUser() user: SessionUser, @Res({ passthrough: true }) res: Response, @Param('id', ParseUUIDPipe) id: string, @Param('fileId', ParseUUIDPipe) fileId: string): Promise<StreamableFile> {
    return sendFile(res, await this.support.openFile(await this.support.companyViewer(user.id), id, fileId));
  }
}

/** Admin › Support & Communications › tickets (Admin §9.1; Ticketing §4). Reading: support.view; working: support.manage. */
@Controller('admin/support/tickets')
@RequireCapability('admin.support')
export class AdminSupportController {
  constructor(private readonly support: SupportService) {}

  @Get()
  async list(@CurrentUser() user: SessionUser, @Query({ schema: adminTicketQuerySchema }) query: z.output<typeof adminTicketQuerySchema>): Promise<AdminTicketsPage> {
    return this.support.adminList(await this.support.staffViewer(user.id), query);
  }

  @Get(':id')
  async detail(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<AdminTicketView> {
    return this.support.adminDetail(await this.support.staffViewer(user.id), id);
  }

  @Post(':id/files')
  async upload(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Query('name') name: string): Promise<FileMeta> {
    return this.support.staffUpload(await this.support.staffViewer(user.id), actor(user, req), id, { name: String(name ?? 'file'), body: rawBody(req) });
  }

  @Post(':id/messages')
  @HttpCode(200)
  async reply(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: staffReplySchema }) body: z.output<typeof staffReplySchema>): Promise<AdminTicketView> {
    const v = await this.support.staffViewer(user.id);
    await this.support.reply(v, actor(user, req), id, body);
    return this.support.adminDetail(v, id);
  }

  @Put(':id')
  async update(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: ticketUpdateSchema }) body: z.output<typeof ticketUpdateSchema>): Promise<AdminTicketView> {
    return this.support.update(await this.support.staffViewer(user.id), actor(user, req), id, body);
  }

  @Post(':id/close')
  @HttpCode(200)
  async close(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: ticketCloseSchema }) body: z.output<typeof ticketCloseSchema>): Promise<AdminTicketView> {
    const v = await this.support.staffViewer(user.id);
    await this.support.close(v, actor(user, req), id, body.version);
    return this.support.adminDetail(v, id);
  }

  @Post(':id/reopen')
  @HttpCode(200)
  async reopen(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: ticketReopenSchema }) body: z.output<typeof ticketReopenSchema>): Promise<AdminTicketView> {
    const v = await this.support.staffViewer(user.id);
    await this.support.reopen(v, actor(user, req), id, body.version);
    return this.support.adminDetail(v, id);
  }

  @Get(':id/files/:fileId')
  async file(@CurrentUser() user: SessionUser, @Res({ passthrough: true }) res: Response, @Param('id', ParseUUIDPipe) id: string, @Param('fileId', ParseUUIDPipe) fileId: string): Promise<StreamableFile> {
    return sendFile(res, await this.support.openFile(await this.support.staffViewer(user.id), id, fileId));
  }
}

/**
 * Admin › Support › desk settings and performance (7.2b, P-61): canned responses, categories, working hours and
 * the performance report. Reading: support.view; changing: support.manage (checked in the service).
 */
@Controller('admin/support')
@RequireCapability('admin.support')
export class AdminSupportDeskController {
  constructor(
    private readonly support: SupportService,
    private readonly desk: SupportDeskService,
    private readonly reports: SupportReportsService,
  ) {}

  private async viewer(userId: string) {
    return this.support.staffViewer(userId);
  }

  @Get('report')
  async report(@Query({ schema: supportReportQuerySchema }) query: z.output<typeof supportReportQuerySchema>): Promise<SupportReport> {
    return this.reports.report(query);
  }

  @Get('hours')
  async hours(@CurrentUser() user: SessionUser): Promise<SupportHoursView> {
    return this.desk.hoursView(await this.viewer(user.id));
  }

  @Put('hours')
  async saveHours(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: supportHoursSchema }) body: z.output<typeof supportHoursSchema>): Promise<SupportHoursView> {
    return this.desk.saveHours(await this.viewer(user.id), actor(user, req), body);
  }

  @Get('categories')
  async categories(@CurrentUser() user: SessionUser): Promise<TicketCategoriesView> {
    return this.desk.categoriesView(await this.viewer(user.id));
  }

  @Post('categories')
  async createCategory(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: ticketCategorySchema }) body: z.output<typeof ticketCategorySchema>): Promise<TicketCategoriesView> {
    return this.desk.createCategory(await this.viewer(user.id), actor(user, req), body);
  }

  @Put('categories/:id')
  async updateCategory(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: ticketCategorySchema }) body: z.output<typeof ticketCategorySchema>): Promise<TicketCategoriesView> {
    return this.desk.updateCategory(await this.viewer(user.id), actor(user, req), id, body);
  }

  @Post('categories/:id/move')
  @HttpCode(200)
  async moveCategory(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: ticketCategoryMoveSchema }) body: z.output<typeof ticketCategoryMoveSchema>): Promise<TicketCategoriesView> {
    return this.desk.moveCategory(await this.viewer(user.id), id, body.direction);
  }

  @Get('responses')
  async canned(@CurrentUser() user: SessionUser): Promise<CannedResponsesView> {
    return this.desk.cannedView(await this.viewer(user.id));
  }

  @Post('responses')
  async createCanned(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: cannedResponseSchema }) body: z.output<typeof cannedResponseSchema>): Promise<CannedResponsesView> {
    return this.desk.saveCanned(await this.viewer(user.id), actor(user, req), null, body);
  }

  @Put('responses/:id')
  async updateCanned(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: cannedResponseSchema }) body: z.output<typeof cannedResponseSchema>): Promise<CannedResponsesView> {
    return this.desk.saveCanned(await this.viewer(user.id), actor(user, req), id, body);
  }
}
