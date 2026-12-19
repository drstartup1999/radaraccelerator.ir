import { z } from 'zod';

/**
 * In-app notifications (Admin §9.2; 7.4a, P-69). Modules publish domain events; the notifications module turns
 * the ones below into one notification per recipient. The default wording lives here; 7.4b lets admins edit it.
 */

export const NOTIFICATION_AUDIENCES = ['company', 'staff'] as const;
export type NotificationAudience = (typeof NOTIFICATION_AUDIENCES)[number];

export const NOTIFICATION_REF_KINDS = ['task', 'report', 'event', 'ticket', 'order', 'application', 'announcement', 'evaluation'] as const;
export type NotificationRefKind = (typeof NOTIFICATION_REF_KINDS)[number];

export interface NotificationTemplate {
  /** Group shown in the admin list (7.4b). */
  group: string;
  /** What triggers it, in words. */
  trigger: string;
  /** Who receives it, in words. */
  who: string;
  title: string;
  /** `{subject}` is replaced with the record's name (task title, ticket subject, program title…). */
  body: string;
}

export const NOTIFICATION_TEMPLATES = {
  'task.assigned': { group: 'وظایف و گزارش‌ها', trigger: 'وظیفه‌ی تازه برای شرکت', who: 'اعضای شرکت', title: 'وظیفه‌ی تازه', body: 'وظیفه‌ی «{subject}» برای شرکت شما ثبت شد.' },
  'task.reviewed': { group: 'وظایف و گزارش‌ها', trigger: 'بررسی پاسخ وظیفه', who: 'اعضای شرکت', title: 'وظیفه بررسی شد', body: 'پاسخ شما به وظیفه‌ی «{subject}» بررسی شد.' },
  'report.reviewed': { group: 'وظایف و گزارش‌ها', trigger: 'بررسی گزارش دوره‌ای', who: 'اعضای شرکت', title: 'گزارش بررسی شد', body: 'گزارش «{subject}» بررسی شد.' },
  'event.created': { group: 'جلسه‌ها', trigger: 'ثبت جلسه یا رویداد', who: 'شرکت‌کنندگان و شرکت‌های دعوت‌شده', title: 'جلسه‌ی تازه', body: 'جلسه‌ی «{subject}» در تقویم شما ثبت شد.' },
  'event.updated': { group: 'جلسه‌ها', trigger: 'ویرایش جلسه', who: 'شرکت‌کنندگان و شرکت‌های دعوت‌شده', title: 'جلسه ویرایش شد', body: 'جزئیات جلسه‌ی «{subject}» تغییر کرد.' },
  'event.rescheduled': { group: 'جلسه‌ها', trigger: 'تغییر زمان جلسه', who: 'شرکت‌کنندگان و شرکت‌های دعوت‌شده', title: 'زمان جلسه تغییر کرد', body: 'زمان جلسه‌ی «{subject}» تغییر کرد.' },
  'event.cancelled': { group: 'جلسه‌ها', trigger: 'لغو جلسه', who: 'شرکت‌کنندگان و شرکت‌های دعوت‌شده', title: 'جلسه لغو شد', body: 'جلسه‌ی «{subject}» لغو شد.' },
  'info_request.created': { group: 'پذیرش', trigger: 'درخواست اطلاعات تکمیلی', who: 'اعضای شرکت', title: 'اطلاعات تکمیلی خواسته شد', body: 'برای درخواست شما در «{subject}» اطلاعات تکمیلی خواسته شده است.' },
  'admission.announced': { group: 'پذیرش', trigger: 'اعلام نتیجه‌ی پذیرش', who: 'اعضای شرکت', title: 'نتیجه‌ی پذیرش اعلام شد', body: 'نتیجه‌ی درخواست شما در «{subject}» اعلام شد.' },
  'ticket.replied': { group: 'پشتیبانی', trigger: 'پاسخ پشتیبانی به تیکت', who: 'اعضای شرکت', title: 'پاسخ تازه به تیکت', body: 'پشتیبانی به تیکت «{subject}» پاسخ داد.' },
  'ticket.status': { group: 'پشتیبانی', trigger: 'تغییر وضعیت تیکت', who: 'اعضای شرکت', title: 'وضعیت تیکت تغییر کرد', body: 'وضعیت تیکت «{subject}» تغییر کرد.' },
  'ticket.closed': { group: 'پشتیبانی', trigger: 'بستن تیکت', who: 'اعضای شرکت', title: 'تیکت بسته شد', body: 'تیکت «{subject}» بسته شد.' },
  'ticket.company_replied': { group: 'پشتیبانی', trigger: 'پاسخ شرکت به تیکت سپرده‌شده', who: 'کارشناس پشتیبانی مسئول', title: 'پاسخ تازه از شرکت', body: 'شرکت به تیکت «{subject}» پاسخ داد.' },
  'ticket.assigned': { group: 'پشتیبانی', trigger: 'سپردن تیکت به کارشناس', who: 'کارشناس پشتیبانی مسئول', title: 'تیکت به شما سپرده شد', body: 'تیکت «{subject}» به شما سپرده شد.' },
  'order.paid': { group: 'مالی', trigger: 'پرداخت موفق سفارش', who: 'اعضای شرکت', title: 'پرداخت انجام شد', body: 'پرداخت سفارش «{subject}» انجام شد و فاکتور آن آماده است.' },
  'announcement.published': { group: 'اطلاعیه‌ها', trigger: 'اطلاعیه‌ی تیم شتاب‌دهنده', who: 'اعضای شرکت‌های شرکت‌کننده', title: 'اطلاعیه‌ی تازه', body: '«{subject}»' },
  'evaluation.requested': { group: 'پذیرش', trigger: 'درخواست ارزیابی متقاضی', who: 'کوچ، منتور یا ارزیاب مرحله', title: 'ارزیابی تازه در انتظار شماست', body: 'متقاضی «{subject}» به مرحله‌ای رسیده که ارزیابی آن با شماست.' },
  'refund.succeeded': { group: 'مالی', trigger: 'بازپرداخت', who: 'اعضای شرکت', title: 'بازپرداخت انجام شد', body: 'بازپرداخت سفارش «{subject}» انجام شد.' },
} as const satisfies Record<string, NotificationTemplate>;
export type NotificationType = keyof typeof NOTIFICATION_TEMPLATES;
export const isNotificationType = (t: string): t is NotificationType => t in NOTIFICATION_TEMPLATES;

export const NOTIFICATION_LIMITS = { pageSize: 20, latest: 6, subjectMax: 120 } as const;

export const notificationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  unread: z.enum(['1']).optional(),
});
export type NotificationQuery = z.output<typeof notificationQuerySchema>;

export const notificationAudienceQuerySchema = z.object({ audience: z.enum(NOTIFICATION_AUDIENCES) });

export interface NotificationView {
  id: string;
  type: string;
  title: string;
  body: string;
  ref: { kind: NotificationRefKind; id: string; companyId: string | null };
  createdAt: string;
  read: boolean;
}

export interface NotificationSummary {
  unread: number;
  latest: NotificationView[];
}

export interface NotificationPage {
  items: NotificationView[];
  total: number;
  unread: number;
  page: number;
  pageSize: number;
}

// ─── Admin › Support & communications › Notifications (Admin §9.2–9.3; 7.4b, P-70) ─────────────────────────

export const NOTIFICATION_CHANNELS = ['sms', 'email'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];
export const NOTIFICATION_CHANNEL_LABELS: Record<NotificationChannel, string> = { sms: 'پیامک', email: 'ایمیل' };
export const DELIVERY_STATUSES = ['sent', 'failed', 'skipped'] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];
export const DELIVERY_STATUS_LABELS: Record<DeliveryStatus, string> = { sent: 'فرستاده شد', failed: 'ناموفق', skipped: 'فرستاده نشد' };

export const notificationSettingSchema = z.object({
  enabled: z.boolean(),
  title: z.string().trim().min(3, 'عنوان دست‌کم ۳ نویسه است.').max(80, 'عنوان حداکثر ۸۰ نویسه است.'),
  body: z.string().trim().min(10, 'متن دست‌کم ۱۰ نویسه است.').max(300, 'متن حداکثر ۳۰۰ نویسه است.'),
  sms: z.boolean(),
  email: z.boolean(),
  /** The version the editor started from; a stale save is refused. */
  version: z.number().int().min(0),
});
export type NotificationSettingInput = z.output<typeof notificationSettingSchema>;

export interface NotificationSettingView {
  type: NotificationType;
  group: string;
  trigger: string;
  who: string;
  enabled: boolean;
  title: string;
  body: string;
  sms: boolean;
  email: boolean;
  /** True while the wording is the built-in default. */
  isDefault: boolean;
  defaults: { title: string; body: string };
  version: number;
  updatedAt: string | null;
  updatedBy: string | null;
  /** In-app notifications written in the last 30 days. */
  sent30: number;
}

export interface NotificationSettingsView {
  items: NotificationSettingView[];
  channels: Record<NotificationChannel, { live: boolean; provider: string }>;
  canManage: boolean;
}

export const notificationHistoryQuerySchema = z.object({
  type: z.string().max(60).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type NotificationHistoryQuery = z.output<typeof notificationHistoryQuerySchema>;

export interface NotificationHistoryRow {
  id: string;
  type: string;
  typeLabel: string;
  title: string;
  recipient: string;
  audience: NotificationAudience;
  createdAt: string;
  readAt: string | null;
  deliveries: { channel: NotificationChannel; status: DeliveryStatus; detail: string }[];
}

export interface NotificationHistoryView {
  items: NotificationHistoryRow[];
  total: number;
  page: number;
  pageSize: number;
  types: { type: string; label: string }[];
}

// ─── Announcements (Company §13.5 G; 7.4c, P-71) ────────────────────────────────────────────────────────────

export const ANNOUNCEMENT_LIMITS = { titleMin: 5, titleMax: 120, bodyMin: 20, bodyMax: 4000, pageSize: 20 } as const;

export const announcementSchema = z.object({
  title: z.string().trim().min(ANNOUNCEMENT_LIMITS.titleMin, 'عنوان دست‌کم ۵ نویسه است.').max(ANNOUNCEMENT_LIMITS.titleMax, 'عنوان حداکثر ۱۲۰ نویسه است.'),
  body: z.string().trim().min(ANNOUNCEMENT_LIMITS.bodyMin, 'متن دست‌کم ۲۰ نویسه است.').max(ANNOUNCEMENT_LIMITS.bodyMax, 'متن حداکثر ۴۰۰۰ نویسه است.'),
  /** Empty = participants of every program. */
  programId: z.union([z.string().uuid(), z.literal('')]).default(''),
});
export type AnnouncementInput = z.output<typeof announcementSchema>;

export interface AnnouncementView {
  id: string;
  title: string;
  body: string;
  program: string | null;
  createdAt: string;
  createdBy: string;
}

export interface AdminAnnouncementsView {
  items: (AnnouncementView & { companies: number; people: number })[];
  programs: { id: string; title: string; participants: number }[];
  /** Participants of every program right now, for the «all programs» choice. */
  allParticipants: number;
  canManage: boolean;
}

export interface CompanyAnnouncementsView {
  items: AnnouncementView[];
}
