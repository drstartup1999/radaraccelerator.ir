import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import { announcementSchema, type AdminAnnouncementsView, type CompanyAnnouncementsView } from '@radar/contracts';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { RequireCapability } from '../access/capability.guard.js';
import { AnnouncementsService } from './announcements.service.js';

/** Admin › Support & communications › Announcements (7.4c, P-71). */
@Controller('admin/announcements')
@RequireCapability('admin.support')
export class AdminAnnouncementsController {
  constructor(private readonly announcements: AnnouncementsService) {}

  @Get()
  list(@CurrentUser() user: SessionUser): Promise<AdminAnnouncementsView> {
    return this.announcements.adminList(user.id);
  }

  @Post()
  send(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: announcementSchema }) body: z.output<typeof announcementSchema>): Promise<AdminAnnouncementsView> {
    return this.announcements.send({ id: user.id, ip: clientIp(req) }, body);
  }
}

/** Company › Communication › Announcements (Company §13.5 G). */
@Controller('workspace/company/announcements')
@RequireCapability('company.communication', 'archived')
export class CompanyAnnouncementsController {
  constructor(private readonly announcements: AnnouncementsService) {}

  @Get()
  list(@CurrentUser() user: SessionUser): Promise<CompanyAnnouncementsView> {
    return this.announcements.forCompany(user.id);
  }
}
