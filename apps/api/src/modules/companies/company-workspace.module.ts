import { Body, Controller, Delete, Get, Module, Param, ParseUUIDPipe, Post, Put, Req } from '@nestjs/common';
import { addMemberSchema, saveCompanyProfileSchema, updateMemberSchema, type CompanyDashboard, type CompanyProfileView, type TeamView } from '@radar/contracts';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { AccessModule } from '../access/access.module.js';
import { RequireCapability } from '../access/capability.guard.js';
import { AdmissionModule } from '../admission/admission.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { ProgramsModule } from '../programs/programs.module.js';
import { CompanyWorkspaceService } from './company-workspace.service.js';

const actor = (user: SessionUser, req: RadarRequest) => ({ id: user.id, ip: clientIp(req) });

/** Company workspace › Dashboard. */
@Controller('workspace/company')
export class CompanyWorkspaceController {
  constructor(private readonly company: CompanyWorkspaceService) {}

  @RequireCapability('company.dashboard')
  @Get('dashboard')
  dashboard(@CurrentUser() user: SessionUser): Promise<CompanyDashboard> {
    return this.company.dashboard(user.id);
  }

  /** Company Profile & Team: readable while the module is at least limited; the service decides what may change. */
  @RequireCapability('company.profile', 'limited')
  @Get('profile')
  profile(@CurrentUser() user: SessionUser): Promise<CompanyProfileView> {
    return this.company.profile(user.id);
  }

  @RequireCapability('company.profile', 'limited')
  @Put('profile')
  saveProfile(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: saveCompanyProfileSchema }) body: z.output<typeof saveCompanyProfileSchema>): Promise<CompanyProfileView> {
    return this.company.saveProfile(actor(user, req), body);
  }

  @RequireCapability('company.profile', 'limited')
  @Get('team')
  team(@CurrentUser() user: SessionUser): Promise<TeamView> {
    return this.company.team(user.id);
  }

  @RequireCapability('company.profile', 'limited')
  @Post('team')
  add(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: addMemberSchema }) body: z.output<typeof addMemberSchema>): Promise<TeamView> {
    return this.company.addMember(actor(user, req), body);
  }

  @RequireCapability('company.profile', 'limited')
  @Put('team/:id')
  update(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: updateMemberSchema }) body: z.output<typeof updateMemberSchema>): Promise<TeamView> {
    return this.company.updateMember(actor(user, req), id, body);
  }

  @RequireCapability('company.profile', 'limited')
  @Delete('team/:id')
  remove(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string): Promise<TeamView> {
    return this.company.removeMember(actor(user, req), id);
  }
}

/** Separate from CompaniesModule (which identity imports) so it can use identity, programs and admission without a cycle. */
@Module({
  imports: [AccessModule, IdentityModule, ProgramsModule, AdmissionModule],
  controllers: [CompanyWorkspaceController],
  providers: [CompanyWorkspaceService],
})
export class CompanyWorkspaceModule {}
