import { Body, Controller, Get, Param, ParseUUIDPipe, Put, Req } from '@nestjs/common';
import { admissionSetupSchema, type AdmissionSetupView } from '@radar/contracts';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { RequireCapability } from '../access/capability.guard.js';
import { AdmissionAdminService } from './admission-admin.service.js';

/** Admin › Programs › admission stages. Reads need programs.view (the nav item); saving needs programs.manage. */
@Controller('admin/programs/:id/admission')
@RequireCapability('admin.programs')
export class AdmissionAdminController {
  constructor(private readonly admission: AdmissionAdminService) {}

  @Get()
  view(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<AdmissionSetupView> {
    return this.admission.view(user.id, id);
  }

  @Put()
  save(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: admissionSetupSchema }) body: z.output<typeof admissionSetupSchema>) {
    return this.admission.save({ id: user.id, ip: clientIp(req) }, id, body);
  }
}
