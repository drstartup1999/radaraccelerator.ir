import { Module } from '@nestjs/common';
import { UsersImportTarget } from './import-target.js';
import { AccessModule } from '../access/access.module.js';
import { CompaniesModule } from '../companies/companies.service.js';
import { AuthController } from './auth.controller.js';
import { OtpService } from './otp.service.js';
import { RegistrationService } from './registration.service.js';
import { UserDirectoryService } from './user-directory.service.js';
import { UsersAdminController } from './users-admin.controller.js';
import { UsersAdminService } from './users-admin.service.js';
import { SessionGuard } from './session.guard.js';
import { SessionService } from './session.service.js';
import { LogSmsSender, SmsSender } from './sms.adapter.js';

@Module({
  imports: [AccessModule, CompaniesModule],
  controllers: [AuthController, UsersAdminController],
  // The real SMS provider replaces LogSmsSender here once chosen (inputs-needed.md).
  providers: [OtpService, RegistrationService, UsersAdminService, UsersImportTarget, UserDirectoryService, SessionService, SessionGuard, { provide: SmsSender, useClass: LogSmsSender }],
  exports: [SessionService, SessionGuard, UserDirectoryService, SmsSender],
})
export class IdentityModule {}
