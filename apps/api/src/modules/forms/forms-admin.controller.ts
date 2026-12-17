import { Body, Controller, Get, Param, ParseIntPipe, ParseUUIDPipe, Post, Put, Query, Req } from '@nestjs/common';
import {
  createTemplateSchema,
  publishVersionSchema,
  saveDraftSchema,
  templateQuerySchema,
  templateStatusSchema,
  updateTemplateInfoSchema,
} from '@radar/contracts';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { RequireCapability } from '../access/capability.guard.js';
import { FormsAdminService } from './forms-admin.service.js';

const actor = (user: SessionUser, req: RadarRequest) => ({ id: user.id, ip: clientIp(req) });

/** Admin › Reports & System › Templates (§10.5). The service checks templates.view / templates.manage. */
@Controller('admin/templates')
@RequireCapability('admin.reports')
export class FormsAdminController {
  constructor(private readonly forms: FormsAdminService) {}

  @Get()
  list(@CurrentUser() user: SessionUser, @Query({ schema: templateQuerySchema }) query: z.output<typeof templateQuerySchema>) {
    return this.forms.list(user.id, query);
  }

  @Get(':id')
  detail(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.forms.detail(user.id, id);
  }

  @Get(':id/versions/:number')
  version(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string, @Param('number', ParseIntPipe) number: number) {
    return this.forms.version(user.id, id, number);
  }

  @Post()
  create(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: createTemplateSchema }) body: z.output<typeof createTemplateSchema>) {
    return this.forms.create(actor(user, req), body);
  }

  @Put(':id/info')
  info(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: updateTemplateInfoSchema }) body: z.output<typeof updateTemplateInfoSchema>) {
    return this.forms.updateInfo(actor(user, req), id, body);
  }

  @Put(':id/draft')
  draft(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: saveDraftSchema }) body: z.output<typeof saveDraftSchema>) {
    return this.forms.saveDraft(actor(user, req), id, body);
  }

  @Post(':id/versions')
  publish(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: publishVersionSchema }) body: z.output<typeof publishVersionSchema>) {
    return this.forms.publish(actor(user, req), id, body);
  }

  @Put(':id/status')
  status(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: templateStatusSchema }) body: z.output<typeof templateStatusSchema>) {
    return this.forms.setStatus(actor(user, req), id, body);
  }
}
