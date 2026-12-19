import { Global, Injectable, Module } from '@nestjs/common';
import type { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';

export interface AuditSearch {
  q: string;
  group: string;
  actorId: string;
  entity: string;
  start: Date | null;
  end: Date | null;
  skip: number;
  take: number;
}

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

  /** Read-only search for the activity history page (7.3a). */
  search(f: AuditSearch) {
    return searchAudit(this.prisma, f);
  }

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

/** Searching the log (Admin §10.2): newest first, plus the groups (action prefixes) present. Read-only. */
export async function searchAudit(prisma: PrismaService, f: AuditSearch) {
  const and: Prisma.AuditLogWhereInput[] = [];
  if (f.group) and.push({ action: { startsWith: `${f.group}.` } });
  if (f.actorId) and.push({ actorId: f.actorId });
  if (f.entity) and.push({ OR: [{ entityId: f.entity }, { entityType: f.entity }] });
  if (f.start || f.end) and.push({ at: { ...(f.start ? { gte: f.start } : {}), ...(f.end ? { lte: f.end } : {}) } });
  if (f.q) and.push({ OR: [{ action: { contains: f.q, mode: 'insensitive' } }, { entityId: f.q }, { ip: f.q }, { entityType: { contains: f.q, mode: 'insensitive' } }] });
  const where: Prisma.AuditLogWhereInput = { AND: and };
  const [rows, total, groups] = await Promise.all([
    prisma.client.auditLog.findMany({ where, orderBy: [{ at: 'desc' }, { id: 'desc' }], skip: f.skip, take: f.take }),
    prisma.client.auditLog.count({ where }),
    prisma.client.$queryRaw<{ g: string; n: bigint }[]>`select split_part(action, '.', 1) as g, count(*) as n from audit_logs group by 1 order by 2 desc`,
  ]);
  return { rows, total, groups: groups.map((x) => ({ key: x.g, count: Number(x.n) })) };
}

@Global()
@Module({ providers: [AuditService], exports: [AuditService] })
export class AuditModule {}
