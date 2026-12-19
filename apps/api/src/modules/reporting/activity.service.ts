import { ForbiddenException, Injectable } from '@nestjs/common';
import { AUDIT_PAGE_SIZE, auditGroupLabel, auditGroupOf, tehranDayEnd, tehranDayStart, type AuditPage, type AuditQuery } from '@radar/contracts';
import { AccessService } from '../access/access.service.js';
import { AuditService } from '../audit/audit.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';

/** Admin › Reports & System › Activity history (Admin §10.2; 7.3a, P-62). Reading needs system.manage. */
@Injectable()
export class ActivityService {
  constructor(
    private readonly audit: AuditService,
    private readonly access: AccessService,
    private readonly users: UserDirectoryService,
  ) {}

  async page(userId: string, q: AuditQuery): Promise<AuditPage> {
    if (!(await this.access.can(userId, 'system.manage'))) throw new ForbiddenException('دیدن تاریخچه‌ی فعالیت مجوز «مدیریت سیستم» می‌خواهد.');
    const { rows, total, groups } = await this.audit.search({
      q: q.q,
      group: q.group,
      actorId: q.actor,
      entity: q.entity,
      start: q.from ? tehranDayStart(q.from) : null,
      end: q.to ? tehranDayEnd(q.to) : null,
      skip: (q.page - 1) * AUDIT_PAGE_SIZE,
      take: AUDIT_PAGE_SIZE,
    });
    const people = await this.users.basics([...new Set([...rows.map((r) => r.actorId), q.actor || null].filter((x): x is string => !!x))]);
    return {
      items: rows.map((r) => {
        const group = auditGroupOf(r.action);
        return {
          id: r.id,
          at: r.at.toISOString(),
          actor: r.actorId ? { id: r.actorId, name: people.get(r.actorId)?.fullName ?? 'کاربر حذف‌شده' } : null,
          action: r.action,
          group,
          groupLabel: auditGroupLabel(group),
          entityType: r.entityType,
          entityId: r.entityId,
          ip: r.ip,
          data: r.data ?? null,
        };
      }),
      total,
      page: q.page,
      pageSize: AUDIT_PAGE_SIZE,
      groups: groups.map((g) => ({ ...g, label: auditGroupLabel(g.key) })).sort((a, b) => a.label.localeCompare(b.label, 'fa')),
      actor: q.actor ? { id: q.actor, name: people.get(q.actor)?.fullName ?? '—' } : null,
    };
  }
}
