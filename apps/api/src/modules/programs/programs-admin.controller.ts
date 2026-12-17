import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, Query, Req } from '@nestjs/common';
import {
  createProgramSchema,
  programCapacitySchema,
  programGeneralSchema,
  programQuerySchema,
  programScheduleSchema,
  programStaffSchema,
  programStatusSchema,
  type AdminProgramDetail,
  type AdminProgramPage,
  type StaffCandidate,
} from '@radar/contracts';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { RequireCapability } from '../access/capability.guard.js';
import { ProgramsAdminService } from './programs-admin.service.js';

const actor = (user: SessionUser, req: RadarRequest) => ({ id: user.id, ip: clientIp(req) });

/** Admin › Programs & Activities. Reading needs programs.view (the nav item); writes need programs.manage. */
@Controller('admin/programs')
@RequireCapability('admin.programs')
export class ProgramsAdminController {
  constructor(private readonly programs: ProgramsAdminService) {}

  @Get()
  list(@Query({ schema: programQuerySchema }) query: z.output<typeof programQuerySchema>): Promise<AdminProgramPage> {
    return this.programs.list(query);
  }

  @Get('staff-candidates')
  candidates(): Promise<StaffCandidate[]> {
    return this.programs.candidates();
  }

  @Get(':id')
  detail(@Param('id', ParseUUIDPipe) id: string): Promise<AdminProgramDetail> {
    return this.programs.detail(id);
  }

  @Post()
  create(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: createProgramSchema }) body: z.output<typeof createProgramSchema>) {
    return this.programs.create(actor(user, req), body);
  }

  @Put(':id/general')
  general(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: programGeneralSchema }) body: z.output<typeof programGeneralSchema>) {
    return this.programs.updateGeneral(actor(user, req), id, body);
  }

  @Put(':id/schedule')
  schedule(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: programScheduleSchema }) body: z.output<typeof programScheduleSchema>) {
    return this.programs.updateSchedule(actor(user, req), id, body);
  }

  @Put(':id/capacity')
  capacity(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: programCapacitySchema }) body: z.output<typeof programCapacitySchema>) {
    return this.programs.updateCapacity(actor(user, req), id, body);
  }

  @Put(':id/staff')
  staff(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: programStaffSchema }) body: z.output<typeof programStaffSchema>) {
    return this.programs.updateStaff(actor(user, req), id, body);
  }

  @Put(':id/status')
  status(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: programStatusSchema }) body: z.output<typeof programStatusSchema>) {
    return this.programs.setStatus(actor(user, req), id, body);
  }
}
