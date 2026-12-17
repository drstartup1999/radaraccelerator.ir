import { Body, Controller, Get, Module, Param, ParseUUIDPipe, Put, Query, Req } from '@nestjs/common';
import { coachTagsSchema, companyQuerySchema, type AdminCompanyDetail, type AdminCompanyPage } from '@radar/contracts';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { AccessModule } from '../access/access.module.js';
import { RequireCapability } from '../access/capability.guard.js';
import { IdentityModule } from '../identity/identity.module.js';
import { ProgramsModule } from '../programs/programs.module.js';
import { CompaniesAdminService } from './companies-admin.service.js';

/** Admin › Companies. Reading needs companies.view (the nav item); tagging coaches needs companies.manage. */
@Controller('admin/companies')
@RequireCapability('admin.companies')
export class CompaniesAdminController {
  constructor(private readonly companies: CompaniesAdminService) {}

  @Get()
  list(@Query({ schema: companyQuerySchema }) query: z.output<typeof companyQuerySchema>): Promise<AdminCompanyPage> {
    return this.companies.list(query);
  }

  @Get(':id')
  detail(@Param('id', ParseUUIDPipe) id: string): Promise<AdminCompanyDetail> {
    return this.companies.detail(id);
  }

  @Put('enrollments/:enrollmentId/coaches')
  coaches(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('enrollmentId', ParseUUIDPipe) id: string, @Body({ schema: coachTagsSchema }) body: z.output<typeof coachTagsSchema>) {
    return this.companies.setCoaches({ id: user.id, ip: clientIp(req) }, id, body);
  }
}

/** Separate from CompaniesModule, which identity imports, so this one can use identity without a cycle. */
@Module({
  imports: [AccessModule, IdentityModule, ProgramsModule],
  controllers: [CompaniesAdminController],
  providers: [CompaniesAdminService],
})
export class CompaniesAdminModule {}
