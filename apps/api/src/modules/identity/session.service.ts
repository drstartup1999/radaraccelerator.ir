import type { Prisma } from '@radar/db';
import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { CookieOptions } from 'express';
import { APP_CONFIG, type AppConfig } from '../../core/config.js';
import { PrismaService } from '../../core/prisma.service.js';

export const SESSION_COOKIE = 'radar_session';
const TOUCH_INTERVAL_MS = 5 * 60_000;

const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

/** Opaque, revocable sessions. Only a hash of the token is stored. */
@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.cookieSecure,
      path: '/',
      maxAge: this.config.sessionDays * 86_400_000,
    };
  }

  async create(userId: string, meta: { ip: string | null; userAgent: string | null }) {
    const token = randomBytes(32).toString('base64url');
    const session = await this.prisma.client.session.create({
      data: {
        userId,
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + this.config.sessionDays * 86_400_000),
        ip: meta.ip,
        userAgent: meta.userAgent?.slice(0, 300) ?? null,
      },
    });
    return { token, sessionId: session.id };
  }

  async resolve(token: string): Promise<{ userId: string; sessionId: string } | null> {
    const db = this.prisma.client;
    const s = await db.session.findUnique({
      where: { tokenHash: sha256(token) },
      include: { user: { select: { status: true } } },
    });
    if (!s || s.revokedAt || s.expiresAt <= new Date() || s.user.status !== 'active') return null;
    if (Date.now() - s.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
      await db.session.update({ where: { id: s.id }, data: { lastSeenAt: new Date() } });
    }
    return { userId: s.userId, sessionId: s.id };
  }

  /** Ends every open session of a user (deactivation, archive). */
  async revokeAll(userId: string, tx: Prisma.TransactionClient = this.prisma.client): Promise<void> {
    await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  async revoke(sessionId: string): Promise<void> {
    await this.prisma.client.session.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });
  }
}
