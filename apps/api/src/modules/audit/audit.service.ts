import { Global, Injectable, Module } from '@nestjs/common';
import { PrismaService } from '../../core/prisma.service.js';

export interface AuditEntry {
  actorId?: string | null;
  action: string;
  entityType?: string;
  entityId?: string;
  data?: Record<string, unknown>;
  ip?: string | null;
}

/** Append-only activity log. Never update or delete rows. */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(entry: AuditEntry): Promise<void> {
    await this.prisma.client.auditLog.create({
      data: {
        actorId: entry.actorId ?? null,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        data: (entry.data ?? undefined) as object | undefined,
        ip: entry.ip ?? null,
      },
    });
  }

  /** Latest entries where the user acted or was acted on (Admin spec §5.1 "view account activity"). */
  async forUser(userId: string, limit = 12) {
    return this.prisma.client.auditLog.findMany({
      where: { OR: [{ actorId: userId }, { entityType: 'user', entityId: userId }] },
      orderBy: { at: 'desc' },
      take: limit,
      select: { id: true, at: true, action: true, actorId: true, entityType: true, entityId: true, data: true },
    });
  }

  /** Latest entries about one record, e.g. a program's history. */
  async forEntity(entityType: string, entityId: string, limit = 12) {
    return this.prisma.client.auditLog.findMany({
      where: { entityType, entityId },
      orderBy: { at: 'desc' },
      take: limit,
      select: { id: true, at: true, action: true, actorId: true, data: true },
    });
  }
}

@Global()
@Module({ providers: [AuditService], exports: [AuditService] })
export class AuditModule {}
