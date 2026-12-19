import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, Req } from '@nestjs/common';
import { adminIssueQuerySchema, correctiveActionInputSchema, correctiveStatusSchema, issueCreateSchema, issueReopenSchema, issueResolveSchema, issueUpdateSchema, type AdminIssuesView, type CoachIssuesView } from '@radar/contracts';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { RequireCapability } from '../access/capability.guard.js';
import { CompanyIssuesService } from './issues.service.js';

const actor = (user: SessionUser, req: RadarRequest) => ({ id: user.id, ip: clientIp(req) });

/** Coach › Monitoring & Progress › one company › performance indicators, issues and corrective actions (Coach §3.4 E–F, P-55). */
@Controller('coach/monitoring/:companyId/issues')
@RequireCapability('coach.monitoring')
export class CoachIssuesController {
  constructor(private readonly service: CompanyIssuesService) {}

  @Get()
  view(@CurrentUser() user: SessionUser, @Param('companyId', ParseUUIDPipe) companyId: string): Promise<CoachIssuesView> {
    return this.service.view(user.id, companyId);
  }

  @Post()
  create(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('companyId', ParseUUIDPipe) companyId: string, @Body({ schema: issueCreateSchema }) body: z.output<typeof issueCreateSchema>): Promise<{ id: string }> {
    return this.service.create(actor(user, req), companyId, body);
  }

  @Put(':id')
  @HttpCode(204)
  update(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('companyId', ParseUUIDPipe) companyId: string, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: issueUpdateSchema }) body: z.output<typeof issueUpdateSchema>): Promise<void> {
    return this.service.update(actor(user, req), companyId, id, body);
  }

  @Post(':id/resolve')
  @HttpCode(204)
  resolve(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('companyId', ParseUUIDPipe) companyId: string, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: issueResolveSchema }) body: z.output<typeof issueResolveSchema>): Promise<void> {
    return this.service.resolve(actor(user, req), companyId, id, body.resolution, body.expectedUpdatedAt);
  }

  @Post(':id/reopen')
  @HttpCode(204)
  reopen(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('companyId', ParseUUIDPipe) companyId: string, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: issueReopenSchema }) body: z.output<typeof issueReopenSchema>): Promise<void> {
    return this.service.reopen(actor(user, req), companyId, id, body.expectedUpdatedAt);
  }

  @Post(':id/actions')
  @HttpCode(204)
  addAction(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('companyId', ParseUUIDPipe) companyId: string, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: correctiveActionInputSchema }) body: z.output<typeof correctiveActionInputSchema>): Promise<void> {
    return this.service.addAction(actor(user, req), companyId, id, body);
  }

  @Post(':id/actions/:actionId')
  @HttpCode(204)
  status(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('companyId', ParseUUIDPipe) companyId: string, @Param('id', ParseUUIDPipe) id: string, @Param('actionId', ParseUUIDPipe) actionId: string, @Body({ schema: correctiveStatusSchema }) body: z.output<typeof correctiveStatusSchema>): Promise<void> {
    return this.service.setActionStatus(actor(user, req), companyId, id, actionId, body.status);
  }
}

/** Admin › Companies & CRM › Issues and risks: read-only overview across companies (7.3d2, P-66; companies.view). */
@Controller('admin/issues')
@RequireCapability('admin.companies')
export class AdminIssuesController {
  constructor(private readonly service: CompanyIssuesService) {}

  @Get()
  list(@Query({ schema: adminIssueQuerySchema }) query: z.output<typeof adminIssueQuerySchema>): Promise<AdminIssuesView> {
    return this.service.adminList(query);
  }
}
