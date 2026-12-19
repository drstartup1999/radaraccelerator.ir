import { z } from 'zod';
import { YMD } from './jalali.js';

/**
 * Activity history / audit log viewer (Admin §10.2; 7.3a, P-62). Records are append-only: the database refuses
 * updates and deletes. Only admins with system.manage read them, because entries carry before/after values.
 */

/** Persian names of the record groups (the first part of an action, e.g. `ticket.replied` → ticket). */
export const AUDIT_GROUP_LABELS: Record<string, string> = {
  auth: 'ورود و حساب',
  user: 'کاربران',
  permission_profile: 'پروفایل‌های مجوز',
  company: 'شرکت‌ها',
  enrollment: 'عضویت در برنامه',
  program: 'برنامه‌ها',
  admission: 'مراحل پذیرش',
  application: 'درخواست‌ها',
  evaluation: 'ارزیابی پذیرش',
  info_request: 'درخواست مدرک',
  council: 'شورای راهبردی',
  roadmap: 'نقشه‌ی راه',
  task: 'وظایف',
  report: 'گزارش‌های دوره‌ای',
  library: 'کتابخانه‌ی آموزشی',
  course: 'دوره‌ها',
  quiz: 'آزمون‌ها',
  resource: 'منابع',
  event_type: 'انواع رویداد',
  calendar: 'تقویم',
  mentorship: 'منتورینگ',
  mentor_profile: 'پروفایل منتور',
  partner: 'شرکا',
  partner_category: 'دسته‌ی شرکا',
  partner_request: 'درخواست معرفی',
  conversation: 'گفت‌وگو با کوچ',
  meeting: 'صورت‌جلسه',
  project_evaluation: 'ارزیابی پروژه',
  project_review: 'ارزیابی پروژه‌ی شورا',
  issue: 'مشکلات و ریسک‌ها',
  corrective_action: 'اقدام اصلاحی',
  graduation: 'فارغ‌التحصیلی',
  finance: 'مالی',
  order: 'سفارش‌ها',
  payment: 'پرداخت‌ها',
  discount_code: 'کد تخفیف',
  ticket: 'تیکت‌ها',
  support: 'تنظیمات پشتیبانی',
  content: 'محتوای سایت',
  article: 'اخبار و مقاله‌ها',
  faq: 'پرسش‌های متداول',
  contact: 'پیام‌های تماس',
  brand: 'هویت بصری',
  form: 'قالب‌های فرم',
  template: 'قالب‌ها',
  file: 'فایل‌ها',
  audit: 'تاریخچه‌ی فعالیت',
  report_builder: 'گزارش‌ساز',
  import: 'ورود داده',
  crm: 'CRM داخلی',
  backup: 'پشتیبان‌گیری و بازیابی',
  notification: 'اعلان‌ها',
};
export const auditGroupOf = (action: string) => action.split('.')[0] ?? action;
export const auditGroupLabel = (group: string) => AUDIT_GROUP_LABELS[group] ?? group;

export const AUDIT_PAGE_SIZE = 30;
export const auditQuerySchema = z
  .object({
    /** Free text: action, record id or IP. */
    q: z.string().trim().max(120).optional().default(''),
    group: z.string().trim().regex(/^[a-z_]{0,40}$/, 'گروه معتبر نیست.').optional().default(''),
    actor: z.union([z.uuid(), z.literal('')]).optional().default(''),
    entity: z.string().trim().max(80).optional().default(''),
    from: z.union([z.string().regex(YMD, 'تاریخ معتبر نیست.'), z.literal('')]).optional().default(''),
    to: z.union([z.string().regex(YMD, 'تاریخ معتبر نیست.'), z.literal('')]).optional().default(''),
    page: z.coerce.number().int().min(1).max(5000).optional().default(1),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, { message: 'تاریخ «از» باید پیش از «تا» باشد.', path: ['to'] });
export type AuditQuery = z.output<typeof auditQuerySchema>;

export interface AuditRow {
  id: string;
  at: string;
  actor: { id: string; name: string } | null;
  action: string;
  group: string;
  groupLabel: string;
  entityType: string | null;
  entityId: string | null;
  ip: string | null;
  /** Context, including before/after values when the action recorded them. */
  data: unknown;
}

export interface AuditPage {
  items: AuditRow[];
  total: number;
  page: number;
  pageSize: number;
  /** Groups present in the log, for the filter. */
  groups: { key: string; label: string; count: number }[];
  /** The person filtered on, by name. */
  actor: { id: string; name: string } | null;
}
