import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { OtpService } from './otp.service.js';
import { SessionGuard } from './session.guard.js';
import { SessionService } from './session.service.js';
import { LogSmsSender, SmsSender } from './sms.adapter.js';

@Module({
  controllers: [AuthController],
  // The real SMS provider replaces LogSmsSender here once chosen (inputs-needed.md).
  providers: [OtpService, SessionService, SessionGuard, { provide: SmsSender, useClass: LogSmsSender }],
  exports: [SessionService, SessionGuard],
})
export class IdentityModule {}
