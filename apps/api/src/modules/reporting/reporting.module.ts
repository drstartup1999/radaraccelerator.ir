import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { BackupModule } from '../backup/backup.module.js';
import { FinanceModule } from '../finance/finance.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { ActivityService } from './activity.service.js';
import { AdminDashboardController, AdminDashboardService } from './admin-dashboard.service.js';
import { DataImportService } from './data-import.service.js';
import { ReportBuilderService } from './report-builder.service.js';
import { ReportingController } from './reporting.controller.js';
import { SystemStatusService } from './system-status.service.js';

/** Reports & System Administration (Admin §10; 7.3). */
@Module({
  imports: [AccessModule, IdentityModule, FinanceModule, BackupModule, NotificationsModule],
  controllers: [ReportingController, AdminDashboardController],
  providers: [AdminDashboardService, ActivityService, ReportBuilderService, DataImportService, SystemStatusService],
})
export class ReportingModule {}
