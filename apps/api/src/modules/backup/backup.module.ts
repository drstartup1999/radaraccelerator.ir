import { Module, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { FilesModule } from '../files/files.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { BackupController } from './backup.controller.js';
import { BackupService } from './backup.service.js';
import { MaintenanceMiddleware } from './maintenance.middleware.js';

/** Backup and recovery (Admin §10.4; 7.3e, P-67). Public surface: BackupService. */
@Module({ imports: [AccessModule, IdentityModule, FilesModule], controllers: [BackupController], providers: [BackupService, MaintenanceMiddleware], exports: [BackupService] })
export class BackupModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(MaintenanceMiddleware).forRoutes('*');
  }
}
