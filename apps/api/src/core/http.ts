import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

export const IS_PUBLIC = 'radar:public';
/** Marks a route as reachable without a session. Everything else requires sign-in. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export interface SessionUser {
  id: string;
  sessionId: string;
}

export interface RadarRequest extends Request {
  user?: SessionUser;
}

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): SessionUser => {
  const req = ctx.switchToHttp().getRequest<RadarRequest>();
  if (!req.user) throw new Error('CurrentUser used on a public route');
  return req.user;
});

export function clientIp(req: Request): string | null {
  return req.ip ?? null;
}
