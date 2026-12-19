import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { CompaniesModule } from '../companies/companies.service.js';
import { IdentityModule } from '../identity/identity.module.js';
import { ProgramsModule } from '../programs/programs.module.js';
import { AdminAnnouncementsController, CompanyAnnouncementsController } from './announcements.controller.js';
import { AnnouncementsService } from './announcements.service.js';
import { EmailSender, LogEmailSender } from './email.adapter.js';
import { NotificationsAdminController } from './notifications-admin.controller.js';
import { NotificationsAdminService } from './notifications-admin.service.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';
import { AnnouncementsDashboardWidget } from './dashboard-widget.js';

/**
 * Shared notification infrastructure (Admin §9.2–9.3; P-69, P-70): hears domain events, keeps each person's
 * notifications, sends SMS/email copies through provider ports, and lets admins manage wording and channels.
 * The real email provider replaces LogEmailSender here once chosen (inputs-needed.md).
 */
@Module({
  imports: [AccessModule, IdentityModule, CompaniesModule, ProgramsModule],
  controllers: [NotificationsController, NotificationsAdminController, AdminAnnouncementsController, CompanyAnnouncementsController],
  providers: [NotificationsService, NotificationsAdminService, AnnouncementsService, { provide: EmailSender, useClass: LogEmailSender }, AnnouncementsDashboardWidget],
  exports: [NotificationsService, EmailSender],
})
export class NotificationsModule {}
