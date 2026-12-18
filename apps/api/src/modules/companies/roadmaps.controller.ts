import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import { monitoringQuerySchema, roadmapEditSchema, type CompanyProgramView, type MonitoringPage, type StaffRoadmapView } from '@radar/contracts';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { RequireCapability } from '../access/capability.guard.js';
import { CompanyRoadmapsService } from './roadmaps.service.js';

/** Coach workspace › Monitoring & Progress › roadmaps (Coach spec §3.4 A–B, P-42). */
@Controller('coach/monitoring')
@RequireCapability('coach.monitoring')
export class CoachMonitoringController {
  constructor(private readonly roadmaps: CompanyRoadmapsService) {}

  @Get()
  list(@CurrentUser() user: SessionUser, @Query({ schema: monitoringQuerySchema }) q: z.output<typeof monitoringQuerySchema>): Promise<MonitoringPage> {
    return this.roadmaps.monitoring(user.id, q);
  }

  @Get(':companyId')
  view(@CurrentUser() user: SessionUser, @Param('companyId', ParseUUIDPipe) companyId: string): Promise<StaffRoadmapView> {
    return this.roadmaps.staffView(user.id, companyId);
  }

  @Post(':companyId/roadmap')
  @HttpCode(200)
  edit(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('companyId', ParseUUIDPipe) companyId: string, @Body({ schema: roadmapEditSchema }) body: z.output<typeof roadmapEditSchema>): Promise<StaffRoadmapView> {
    return this.roadmaps.edit({ id: user.id, ip: clientIp(req) }, companyId, body.version, body.change);
  }
}

/** Company workspace › Program & Learning › roadmap (Company spec §13.3 A). Registered and applicant companies get a preview. */
@Controller('workspace/company/program')
export class CompanyProgramController {
  constructor(private readonly roadmaps: CompanyRoadmapsService) {}

  @RequireCapability('company.learning', 'preview')
  @Get()
  view(@CurrentUser() user: SessionUser): Promise<CompanyProgramView> {
    return this.roadmaps.companyView(user.id);
  }
}
