import { Injectable, NotFoundException, type OnModuleInit } from '@nestjs/common';
import {
  isNotificationType,
  NOTIFICATION_LIMITS,
  NOTIFICATION_TEMPLATES,
  type DeliveryStatus,
  type NotificationAudience,
  type NotificationChannel,
  type NotificationType,
  type NotificationPage,
  type NotificationQuery,
  type NotificationRefKind,
  type NotificationSummary,
  type NotificationView,
} from '@radar/contracts';
import type { Prisma } from '@radar/db';
import { DomainEvents, type DomainEvent } from '../../core/events.js';
import { PrismaService } from '../../core/prisma.service.js';
import { CompaniesService } from '../companies/companies.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { SmsSender } from '../identity/sms.adapter.js';
import { EmailSender } from './email.adapter.js';

type Row = Prisma.NotificationGetPayload<object>;

const view = (r: Row): NotificationView => ({
  id: r.id,
  type: r.type,
  title: r.title,
  body: r.body,
  ref: { kind: r.refKind as NotificationRefKind, id: r.refId, companyId: r.companyId },
  createdAt: r.createdAt.toISOString(),
  read: !!r.readAt,
});

const fill = (text: string, subject: string) => text.replaceAll('{subject}', subject.trim().slice(0, NOTIFICATION_LIMITS.subjectMax) || '—');

/**
 * In-app notifications (Admin §9.2; 7.4a, P-69). Listens to domain events and writes one row per recipient:
 * every active member of the companies concerned (shown in the company workspace) and the people named directly
 * (shown in the company workspace if they belong to one of those companies, otherwise in the staff workspaces).
 * Whoever caused the event is never notified of it.
 */
@Injectable()
export class NotificationsService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: DomainEvents,
    private readonly companies: CompaniesService,
    private readonly users: UserDirectoryService,
    private readonly sms: SmsSender,
    private readonly email: EmailSender,
  ) {}

  /** The wording and channels in force for one type: the admin's (7.4b) or the built-in default. */
  async setting(type: NotificationType) {
    const row = await this.prisma.client.notificationSetting.findUnique({ where: { type } });
    const t = NOTIFICATION_TEMPLATES[type];
    return row ?? { type, enabled: true, title: t.title, body: t.body, sms: false, email: false, version: 0, updatedById: null, updatedAt: null };
  }

  onModuleInit() {
    this.events.on(async (e) => {
      await this.deliver(e);
    });
  }

  /** Writes the notifications for one event; returns how many. */
  async deliver(e: DomainEvent): Promise<number> {
    if (!isNotificationType(e.type)) return 0;
    const t = await this.setting(e.type);
    if (!t.enabled) return 0;
    const companyIds = [...new Set(e.audience.companyIds ?? [])];
    const members = await this.companies.members(companyIds);
    const recipients = new Map<string, { audience: NotificationAudience; companyId: string | null }>();
    for (const m of members) recipients.set(m.userId, { audience: 'company', companyId: m.companyId });
    const direct = [...new Set(e.audience.userIds ?? [])].filter((id) => !recipients.has(id));
    if (direct.length) {
      const own = await this.companies.membershipsFor(direct);
      for (const id of direct) {
        const c = own.get(id);
        recipients.set(id, c && companyIds.includes(c.id) ? { audience: 'company', companyId: c.id } : { audience: 'staff', companyId: e.ref.companyId ?? null });
      }
    }
    if (e.actorId) recipients.delete(e.actorId);
    if (!recipients.size) return 0;
    const title = fill(t.title, e.subject);
    const body = fill(t.body, e.subject);
    const rows = await this.prisma.client.notification.createManyAndReturn({
      select: { id: true, userId: true },
      data: [...recipients].map(([userId, to]) => ({
        userId,
        type: e.type,
        audience: to.audience,
        title,
        body,
        refKind: e.ref.kind,
        refId: e.ref.id,
        companyId: to.companyId ?? e.ref.companyId ?? null,
        actorId: e.actorId,
      })),
    });
    if (t.sms || t.email) await this.send(rows, { sms: t.sms, email: t.email }, title, body);
    return rows.length;
  }

  /**
   * SMS and email copies (7.4b, P-70). Every attempt is recorded; while a channel has no provider the attempt is
   * recorded as not sent, so the history shows what would have gone out.
   */
  private async send(rows: { id: string; userId: string }[], on: Record<NotificationChannel, boolean>, title: string, body: string) {
    const reach = await this.users.channels(rows.map((r) => r.userId));
    const sms = this.sms.describe();
    const email = this.email.describe();
    const out: { notificationId: string; channel: NotificationChannel; status: DeliveryStatus; detail: string }[] = [];
    const attempt = async (id: string, channel: NotificationChannel, live: boolean, to: string | null | undefined, go: (to: string) => Promise<void>) => {
      if (!live) return out.push({ notificationId: id, channel, status: 'skipped', detail: channel === 'sms' ? 'سرویس پیامک هنوز وصل نشده است.' : 'سرویس ایمیل هنوز وصل نشده است.' });
      if (!to) return out.push({ notificationId: id, channel, status: 'skipped', detail: channel === 'sms' ? 'شماره‌ی موبایل ندارد.' : 'نشانی ایمیل ثبت نکرده است.' });
      try {
        await go(to);
        out.push({ notificationId: id, channel, status: 'sent', detail: '' });
      } catch (err) {
        out.push({ notificationId: id, channel, status: 'failed', detail: ((err as Error).message || 'خطای ناشناخته').slice(0, 200) });
      }
    };
    for (const r of rows) {
      const to = reach.get(r.userId);
      if (on.sms) await attempt(r.id, 'sms', sms.live, to?.mobile, (m) => this.sms.sendText(m, `${title}\n${body}`));
      if (on.email) await attempt(r.id, 'email', email.live, to?.email, (a) => this.email.send(a, title, body));
    }
    if (out.length) await this.prisma.client.notificationDelivery.createMany({ data: out });
  }

  private where(userId: string, audience: NotificationAudience, unread = false): Prisma.NotificationWhereInput {
    return { userId, audience, ...(unread ? { readAt: null } : {}) };
  }

  async summary(userId: string, audience: NotificationAudience): Promise<NotificationSummary> {
    const [unread, latest] = await Promise.all([
      this.prisma.client.notification.count({ where: this.where(userId, audience, true) }),
      this.prisma.client.notification.findMany({ where: this.where(userId, audience), orderBy: { createdAt: 'desc' }, take: NOTIFICATION_LIMITS.latest }),
    ]);
    return { unread, latest: latest.map(view) };
  }

  async page(userId: string, audience: NotificationAudience, q: NotificationQuery): Promise<NotificationPage> {
    const where = this.where(userId, audience, !!q.unread);
    const size = NOTIFICATION_LIMITS.pageSize;
    const [total, unread, rows] = await Promise.all([
      this.prisma.client.notification.count({ where }),
      this.prisma.client.notification.count({ where: this.where(userId, audience, true) }),
      this.prisma.client.notification.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * size, take: size }),
    ]);
    return { items: rows.map(view), total, unread, page: q.page, pageSize: size };
  }

  /** Only the recipient can mark their own notification; someone else's id looks like a missing one. */
  async markRead(userId: string, id: string): Promise<void> {
    const r = await this.prisma.client.notification.updateMany({ where: { id, userId }, data: { readAt: new Date() } });
    if (!r.count) throw new NotFoundException('این اعلان پیدا نشد.');
    // Marking twice keeps the first time.
  }

  async markAllRead(userId: string, audience: NotificationAudience): Promise<number> {
    return (await this.prisma.client.notification.updateMany({ where: this.where(userId, audience, true), data: { readAt: new Date() } })).count;
  }
}
