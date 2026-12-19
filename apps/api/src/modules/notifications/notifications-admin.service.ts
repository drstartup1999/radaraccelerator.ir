import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import {
  isNotificationType,
  NOTIFICATION_LIMITS,
  NOTIFICATION_TEMPLATES,
  type DeliveryStatus,
  type NotificationAudience,
  type NotificationChannel,
  type NotificationHistoryQuery,
  type NotificationHistoryView,
  type NotificationSettingInput,
  type NotificationSettingsView,
  type NotificationType,
} from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { AccessService } from '../access/access.service.js';
import { AuditService } from '../audit/audit.service.js';
import { SmsSender } from '../identity/sms.adapter.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { EmailSender } from './email.adapter.js';

type Actor = { id: string; ip: string | null };
const TYPES = Object.keys(NOTIFICATION_TEMPLATES) as NotificationType[];
const label = (type: string) => (isNotificationType(type) ? NOTIFICATION_TEMPLATES[type].trigger : type);

/**
 * Admin › Support & communications › Notifications (Admin §9.2–9.3; 7.4b, P-70). support.view reads the settings
 * and the history; support.manage changes the wording and channels. Every change is in the activity history.
 */
@Injectable()
export class NotificationsAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly users: UserDirectoryService,
    private readonly sms: SmsSender,
    private readonly email: EmailSender,
  ) {}

  async settings(userId: string): Promise<NotificationSettingsView> {
    const since = new Date(Date.now() - 30 * 86_400_000);
    const [rows, counts, canManage] = await Promise.all([
      this.prisma.client.notificationSetting.findMany(),
      this.prisma.client.notification.groupBy({ by: ['type'], where: { createdAt: { gte: since } }, _count: { _all: true } }),
      this.access.can(userId, 'support.manage'),
    ]);
    const by = new Map(rows.map((r) => [r.type, r]));
    const sent = new Map(counts.map((c) => [c.type, c._count._all]));
    const names = await this.users.basics(rows.map((r) => r.updatedById));
    const sms = this.sms.describe();
    const email = this.email.describe();
    return {
      canManage,
      channels: { sms: { live: sms.live, provider: sms.provider }, email: { live: email.live, provider: email.provider } },
      items: TYPES.map((type) => {
        const d = NOTIFICATION_TEMPLATES[type];
        const r = by.get(type);
        return {
          type,
          group: d.group,
          trigger: d.trigger,
          who: d.who,
          enabled: r?.enabled ?? true,
          title: r?.title ?? d.title,
          body: r?.body ?? d.body,
          sms: r?.sms ?? false,
          email: r?.email ?? false,
          isDefault: !r || (r.title === d.title && r.body === d.body),
          defaults: { title: d.title, body: d.body },
          version: r?.version ?? 0,
          updatedAt: r?.updatedAt.toISOString() ?? null,
          updatedBy: r ? (names.get(r.updatedById)?.fullName ?? '—') : null,
          sent30: sent.get(type) ?? 0,
        };
      }),
    };
  }

  /** Saves one type. Already-sent notifications keep their words; only new ones use the change. */
  async save(actor: Actor, type: string, input: NotificationSettingInput): Promise<NotificationSettingsView> {
    if (!(await this.access.can(actor.id, 'support.manage'))) throw new ForbiddenException('تغییر اعلان‌ها مجوز «پشتیبانی و ارتباطات — مدیریت» می‌خواهد.');
    if (!isNotificationType(type)) throw new BadRequestException('این نوع اعلان وجود ندارد.');
    const before = await this.prisma.client.notificationSetting.findUnique({ where: { type } });
    if ((before?.version ?? 0) !== input.version) throw new ConflictException('این اعلان در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.');
    const data = { enabled: input.enabled, title: input.title, body: input.body, sms: input.sms, email: input.email, updatedById: actor.id };
    const d = NOTIFICATION_TEMPLATES[type];
    const was = before ?? { enabled: true, title: d.title, body: d.body, sms: false, email: false };
    const changed = (['enabled', 'title', 'body', 'sms', 'email'] as const).filter((k) => was[k] !== input[k]);
    if (!changed.length) return this.settings(actor.id);
    const n = before
      ? (await this.prisma.client.notificationSetting.updateMany({ where: { type, version: before.version }, data: { ...data, version: { increment: 1 } } })).count
      : (await this.prisma.client.notificationSetting.createMany({ data: [{ type, ...data, version: 1 }], skipDuplicates: true })).count;
    if (!n) throw new ConflictException('این اعلان در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.');
    await this.audit.record({
      actorId: actor.id,
      action: 'notification.setting_updated',
      entityType: 'notification_setting',
      ip: actor.ip,
      data: { type, changed, before: Object.fromEntries(changed.map((k) => [k, was[k]])), after: Object.fromEntries(changed.map((k) => [k, input[k]])) },
    });
    return this.settings(actor.id);
  }

  async history(q: NotificationHistoryQuery): Promise<NotificationHistoryView> {
    const size = NOTIFICATION_LIMITS.pageSize;
    const where = q.type && isNotificationType(q.type) ? { type: q.type } : {};
    const [total, rows] = await Promise.all([
      this.prisma.client.notification.count({ where }),
      this.prisma.client.notification.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * size, take: size }),
    ]);
    const [people, deliveries] = await Promise.all([
      this.users.basics(rows.map((r) => r.userId)),
      this.prisma.client.notificationDelivery.findMany({ where: { notificationId: { in: rows.map((r) => r.id) } }, orderBy: { createdAt: 'asc' } }),
    ]);
    const sent = new Map<string, typeof deliveries>();
    for (const d of deliveries) sent.set(d.notificationId, [...(sent.get(d.notificationId) ?? []), d]);
    return {
      total,
      page: q.page,
      pageSize: size,
      types: TYPES.map((t) => ({ type: t, label: NOTIFICATION_TEMPLATES[t].trigger })),
      items: rows.map((r) => ({
        id: r.id,
        type: r.type,
        typeLabel: label(r.type),
        title: r.title,
        recipient: people.get(r.userId)?.fullName ?? 'کاربر حذف‌شده',
        audience: r.audience as NotificationAudience,
        createdAt: r.createdAt.toISOString(),
        readAt: r.readAt?.toISOString() ?? null,
        deliveries: (sent.get(r.id) ?? []).map((d) => ({ channel: d.channel as NotificationChannel, status: d.status as DeliveryStatus, detail: d.detail })),
      })),
    };
  }
}
