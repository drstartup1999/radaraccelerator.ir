import { Body, Controller, HttpCode, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { requestOtpSchema, verifyOtpSchema, type RequestOtpResult } from '@radar/contracts';
import type { Response } from 'express';
import type { z } from 'zod';
import { clientIp, CurrentUser, Public, type RadarRequest, type SessionUser } from '../../core/http.js';
import { AuditService } from '../audit/audit.service.js';
import { PrismaService } from '../../core/prisma.service.js';
import { OtpService } from './otp.service.js';
import { SESSION_COOKIE, SessionService } from './session.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly otp: OtpService,
    private readonly sessions: SessionService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Public()
  @Post('otp/request')
  @HttpCode(200)
  request(
    @Body({ schema: requestOtpSchema }) body: z.output<typeof requestOtpSchema>,
    @Req() req: RadarRequest,
  ): Promise<RequestOtpResult> {
    return this.otp.request(body.mobile, clientIp(req));
  }

  @Public()
  @Post('otp/verify')
  @HttpCode(200)
  async verify(
    @Body({ schema: verifyOtpSchema }) body: z.output<typeof verifyOtpSchema>,
    @Req() req: RadarRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ ok: true }> {
    const ip = clientIp(req);
    const valid = await this.otp.verify(body.mobile, body.code);
    const user = valid
      ? await this.prisma.client.user.findUnique({ where: { mobile: body.mobile }, select: { id: true, status: true } })
      : null;
    if (!user || user.status !== 'active') {
      await this.audit.record({ action: 'auth.sign_in_failed', data: { mobile: body.mobile }, ip });
      // Same message whether the code or the account is wrong.
      throw new UnauthorizedException('کد وارد‌شده درست نیست.');
    }
    const { token, sessionId } = await this.sessions.create(user.id, { ip, userAgent: req.headers['user-agent'] ?? null });
    res.cookie(SESSION_COOKIE, token, this.sessions.cookieOptions());
    await this.audit.record({ actorId: user.id, action: 'user.signed_in', entityType: 'session', entityId: sessionId, ip });
    return { ok: true };
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@CurrentUser() user: SessionUser, @Res({ passthrough: true }) res: Response): Promise<{ ok: true }> {
    await this.sessions.revoke(user.sessionId);
    res.clearCookie(SESSION_COOKIE, { ...this.sessions.cookieOptions(), maxAge: undefined });
    await this.audit.record({ actorId: user.id, action: 'user.signed_out', entityType: 'session', entityId: user.sessionId });
    return { ok: true };
  }
}
