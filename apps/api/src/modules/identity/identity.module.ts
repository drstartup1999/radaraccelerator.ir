import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { CompaniesModule } from '../companies/companies.service.js';
import { AuthController } from './auth.controller.js';
import { OtpService } from './otp.service.js';
import { RegistrationService } from './registration.service.js';
import { SessionGuard } from './session.guard.js';
import { SessionService } from './session.service.js';
import { LogSmsSender, SmsSender } from './sms.adapter.js';

@Module({
  imports: [AccessModule, CompaniesModule],
  controllers: [AuthController],
  // The real SMS provider replaces LogSmsSender here once chosen (inputs-needed.md).
  providers: [OtpService, RegistrationService, SessionService, SessionGuard, { provide: SmsSender, useClass: LogSmsSender }],
  exports: [SessionService, SessionGuard],
})
export class IdentityModule {}
