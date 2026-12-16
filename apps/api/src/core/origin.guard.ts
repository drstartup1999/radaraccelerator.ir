import { ForbiddenException, Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { APP_CONFIG, type AppConfig } from './config.js';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

/** CSRF defence in depth (cookies are SameSite=Lax): state-changing requests must come from our web origin. */
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<Request>();
    if (SAFE.has(req.method)) return true;
    const origin = req.headers.origin;
    if (!origin) return true; // non-browser clients (server-side fetch, tests)
    if (origin === this.config.webOrigin) return true;
    throw new ForbiddenException('درخواست از مبدأ نامعتبر است.');
  }
}
