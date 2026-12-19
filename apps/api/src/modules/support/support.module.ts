import { Module } from '@nestjs/common';
import { SupportReportSource } from './report-source.js';
import { AccessModule } from '../access/access.module.js';
import { CompaniesModule } from '../companies/companies.service.js';
import { FilesModule } from '../files/files.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { AdminSupportController, AdminSupportDeskController, CompanySupportController } from './support.controller.js';
import { SupportDeskService } from './support-desk.service.js';
import { SupportReportsService } from './support-reports.service.js';
import { SupportService } from './support.service.js';
import { SupportDashboardWidget } from './dashboard-widget.js';

/** Support & ticketing (7.2a, P-60): one ticket core for the company and admin workspaces. */
@Module({
  imports: [AccessModule, IdentityModule, CompaniesModule, FilesModule],
  controllers: [CompanySupportController, AdminSupportController, AdminSupportDeskController],
  providers: [SupportService, SupportDeskService, SupportReportsService, SupportReportSource, SupportDashboardWidget],
  exports: [SupportService],
})
export class SupportModule {}
