import { BadRequestException, Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, Req, Res, StreamableFile } from '@nestjs/common';
import {
  crmContactSchema,
  crmContactUpdateSchema,
  crmDocumentQuerySchema,
  crmEntrySchema,
  crmListQuerySchema,
  crmRecordSchema,
  crmRecordUpdateSchema,
  type CrmListView,
  type CrmRecordView,
} from '@radar/contracts';
import type { Response } from 'express';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { RequireCapability } from '../access/capability.guard.js';
import { sendStored } from '../files/send.js';
import { CrmService, type Actor, type CrmViewer } from './crm.service.js';

const actor = (user: SessionUser, req: RadarRequest): Actor => ({ id: user.id, ip: clientIp(req) });
const rawBody = (req: RadarRequest) => {
  const body = (req as unknown as { body: unknown }).body;
  if (!Buffer.isBuffer(body)) throw new BadRequestException({ message: 'فایل دریافت نشد.', code: 'empty' });
  return body;
};

/** The same CRM endpoints for both workspaces; each subclass decides who is looking (P-65). */
abstract class CrmEndpoints {
  constructor(protected readonly crm: CrmService) {}
  protected abstract viewer(userId: string): Promise<CrmViewer>;

  @Get()
  async list(@CurrentUser() user: SessionUser, @Query({ schema: crmListQuerySchema }) query: z.output<typeof crmListQuerySchema>): Promise<CrmListView> {
    return this.crm.list(await this.viewer(user.id), query);
  }

  @Post()
  async create(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: crmRecordSchema }) body: z.output<typeof crmRecordSchema>): Promise<{ id: string }> {
    return this.crm.create(await this.viewer(user.id), actor(user, req), body);
  }

  @Get(':id')
  async detail(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<CrmRecordView> {
    return this.crm.detail(await this.viewer(user.id), id);
  }

  @Put(':id')
  async update(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: crmRecordUpdateSchema }) body: z.output<typeof crmRecordUpdateSchema>): Promise<CrmRecordView> {
    return this.crm.update(await this.viewer(user.id), actor(user, req), id, body);
  }

  @Post(':id/contacts')
  @HttpCode(200)
  async addContact(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: crmContactSchema }) body: z.output<typeof crmContactSchema>): Promise<CrmRecordView> {
    return this.crm.addContact(await this.viewer(user.id), actor(user, req), id, body);
  }

  @Put(':id/contacts/:contactId')
  async updateContact(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Param('contactId', ParseUUIDPipe) contactId: string, @Body({ schema: crmContactUpdateSchema }) body: z.output<typeof crmContactUpdateSchema>): Promise<CrmRecordView> {
    return this.crm.updateContact(await this.viewer(user.id), actor(user, req), id, contactId, body);
  }

  @Post(':id/entries')
  @HttpCode(200)
  async addEntry(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: crmEntrySchema }) body: z.output<typeof crmEntrySchema>): Promise<CrmRecordView> {
    return this.crm.addEntry(await this.viewer(user.id), actor(user, req), id, body);
  }

  /** Raw file body (application/octet-stream); file name and title in the query string. */
  @Post(':id/documents')
  @HttpCode(200)
  async addDocument(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Query({ schema: crmDocumentQuerySchema }) q: z.output<typeof crmDocumentQuerySchema>): Promise<CrmRecordView> {
    return this.crm.addDocument(await this.viewer(user.id), actor(user, req), id, { name: q.name, subject: q.subject, body: rawBody(req) });
  }

  @Get(':id/files/:fileId')
  async download(@Param('id', ParseUUIDPipe) id: string, @Param('fileId', ParseUUIDPipe) fileId: string, @Res({ passthrough: true }) res: Response): Promise<StreamableFile> {
    return sendStored(res, await this.crm.download(id, fileId));
  }
}

/** Admin › Companies & CRM › Internal CRM: companies.view reads, companies.manage records. */
@Controller('admin/crm')
@RequireCapability('admin.companies')
export class AdminCrmController extends CrmEndpoints {
  constructor(crm: CrmService) {
    super(crm);
  }
  protected viewer(userId: string) {
    return this.crm.adminViewer(userId);
  }
}

/** Coach › Companies › Internal CRM: every coach has the same access as an admin with companies.manage. */
@Controller('coach/crm')
@RequireCapability('coach.companies')
export class CoachCrmController extends CrmEndpoints {
  constructor(crm: CrmService) {
    super(crm);
  }
  protected viewer(userId: string) {
    return Promise.resolve(this.crm.coachViewer(userId));
  }
}
