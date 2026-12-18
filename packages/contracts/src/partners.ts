import { z } from 'zod';

/**
 * Partner directory (6.4b, P-50): a curated, admin-managed list of service providers (banks, logistics,
 * customs, insurance, legal, inspection, research, marketing…) for accepted companies, with contact or
 * introduction requests tracked by the accelerator team. Not a marketplace: no prices, orders or payments.
 * Company §13.5 «Partner Directory & Service Providers»; partners are never mentors (P-49).
 */

export const PARTNER_LIMITS = {
  nameMax: 160,
  summaryMax: 300,
  textMax: 3000,
  categoriesMax: 6,
  countriesMax: 30,
  needMin: 10,
  messageMax: 1000,
  categoryMax: 80,
  categoriesTotal: 40,
  logoMb: 2,
} as const;

const fa = (n: number) => n.toLocaleString('fa-IR');
const text = (label: string, min: number, max: number) => z.string().trim().min(min, `${label} دست‌کم ${fa(min)} نویسه است.`).max(max, `${label} حداکثر ${fa(max)} نویسه است.`);
const optionalText = (label: string, max: number) => z.string().trim().max(max, `${label} حداکثر ${fa(max)} نویسه است.`).optional().default('');
const version = z.number().int().min(1);

/** Starting categories from the spec; admins rename, add and archive them (categories are not hardcoded). */
export const DEFAULT_PARTNER_CATEGORIES = [
  'بانک و خدمات مالی',
  'پرداخت و انتقال وجه بین‌المللی',
  'لجستیک، حمل‌ونقل و فورواردری',
  'ترخیص و کارگزاری گمرکی',
  'بیمه',
  'مشاوره‌ی حقوقی و تجارت بین‌الملل',
  'بازرسی، آزمون و صدور گواهی',
  'تحقیقات بازار و هوش تجاری',
  'بازاریابی و توسعه‌ی کسب‌وکار بین‌المللی',
  'سایر خدمات صادراتی',
] as const;

export const partnerCategorySchema = z.object({
  name: text('نام دسته', 2, PARTNER_LIMITS.categoryMax),
});

export const PARTNER_STATUSES = ['draft', 'published', 'archived'] as const;
export type PartnerStatus = (typeof PARTNER_STATUSES)[number];
export const PARTNER_STATUS_LABELS: Record<PartnerStatus, string> = { draft: 'پیش‌نویس', published: 'منتشرشده', archived: 'بایگانی' };

const url = z
  .string()
  .trim()
  .max(300, 'نشانی حداکثر ۳۰۰ نویسه است.')
  .refine((v) => !v || /^https?:\/\/[^\s]+\.[^\s]+$/i.test(v), 'نشانی را کامل و با https:// بنویسید.')
  .optional()
  .default('');
const email = z
  .string()
  .trim()
  .max(160)
  .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'ایمیل درست نیست.')
  .optional()
  .default('');
const phone = z
  .string()
  .trim()
  .max(40)
  .refine((v) => !v || /^[+\d۰-۹\s()-]{5,40}$/.test(v), 'شماره‌ی تماس درست نیست.')
  .optional()
  .default('');

export const partnerSchema = z.object({
  name: text('نام سازمان', 2, PARTNER_LIMITS.nameMax),
  summary: text('معرفی کوتاه', 10, PARTNER_LIMITS.summaryMax),
  categoryIds: z.array(z.uuid()).min(1, 'دست‌کم یک دسته‌ی خدمت انتخاب کنید.').max(PARTNER_LIMITS.categoriesMax, `حداکثر ${fa(PARTNER_LIMITS.categoriesMax)} دسته.`).transform((xs) => [...new Set(xs)]),
  services: text('شرح خدمات', 10, PARTNER_LIMITS.textMax),
  /** Countries or regions served; free text tags so «همه‌ی کشورهای حاشیه‌ی خلیج فارس» also fits. */
  countries: z
    .array(z.string().trim().min(2, 'هر کشور دست‌کم ۲ نویسه است.').max(60, 'هر کشور حداکثر ۶۰ نویسه است.'))
    .max(PARTNER_LIMITS.countriesMax, `حداکثر ${fa(PARTNER_LIMITS.countriesMax)} کشور یا منطقه.`)
    .optional()
    .default([])
    .transform((xs) => [...new Set(xs)]),
  contactPerson: optionalText('رابط', 120),
  phone,
  email,
  website: url,
  channels: optionalText('راه‌های ارتباطی دیگر', 500),
  benefits: optionalText('شرایط ویژه برای شرکت‌های رادار', PARTNER_LIMITS.textMax),
  /** Empty = every program (Company §13.5 D: visibility may be limited to specific programs). */
  programIds: z.array(z.uuid()).max(50).optional().default([]).transform((xs) => [...new Set(xs)]),
  status: z.enum(PARTNER_STATUSES),
  version: version.nullable().optional().default(null),
});
export type PartnerInput = z.output<typeof partnerSchema>;

export interface PartnerCategoryView {
  id: string;
  name: string;
  archived: boolean;
  partners: number;
}

export interface PartnerCard {
  id: string;
  name: string;
  summary: string;
  hasLogo: boolean;
  categories: { id: string; name: string }[];
  countries: string[];
  benefits: boolean;
}

export interface PartnerView extends PartnerCard {
  services: string;
  contactPerson: string;
  phone: string;
  email: string;
  website: string;
  channels: string;
  benefits: boolean;
  benefitsText: string;
}

export interface AdminPartnerRow extends PartnerCard {
  status: PartnerStatus;
  programs: { id: string; name: string }[];
  openRequests: number;
  updatedAt: string;
}

export interface AdminPartnerView extends PartnerView {
  status: PartnerStatus;
  programIds: string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  canManage: boolean;
}

export interface AdminPartnersView {
  canManage: boolean;
  partners: AdminPartnerRow[];
  categories: PartnerCategoryView[];
  programs: { id: string; name: string }[];
  openRequests: number;
}

// ─── Contact / introduction requests (Company §13.5 C) ─────────────────────────

export const PARTNER_REQUEST_STATUSES = ['submitted', 'in_progress', 'introduced', 'closed'] as const;
export type PartnerRequestStatus = (typeof PARTNER_REQUEST_STATUSES)[number];
export const PARTNER_REQUEST_STATUS_LABELS: Record<PartnerRequestStatus, string> = {
  submitted: 'ثبت شد',
  in_progress: 'در حال هماهنگی',
  introduced: 'معرفی انجام شد',
  closed: 'بسته شد',
};
export const PARTNER_REQUEST_KINDS = ['introduction', 'contact'] as const;
export type PartnerRequestKind = (typeof PARTNER_REQUEST_KINDS)[number];
export const PARTNER_REQUEST_KIND_LABELS: Record<PartnerRequestKind, string> = {
  introduction: 'معرفی از طرف تیم شتاب‌دهنده',
  contact: 'هماهنگی تماس',
};

export const partnerRequestSchema = z.object({
  partnerId: z.uuid('شریک را انتخاب کنید.'),
  kind: z.enum(PARTNER_REQUEST_KINDS),
  need: text('شرح نیاز', PARTNER_LIMITS.needMin, PARTNER_LIMITS.textMax),
});

export const partnerRequestUpdateSchema = z
  .object({
    status: z.enum(PARTNER_REQUEST_STATUSES),
    /** Shown to the company. */
    message: optionalText('پیام برای شرکت', PARTNER_LIMITS.messageMax),
    /** Accelerator team only; never sent to the company. */
    note: optionalText('یادداشت داخلی', PARTNER_LIMITS.messageMax),
    version,
  })
  .superRefine((v, ctx) => {
    if ((v.status === 'closed' || v.status === 'introduced') && v.message.length < 5) ctx.addIssue({ code: 'custom', path: ['message'], message: 'برای شرکت بنویسید معرفی چطور انجام شد یا چرا درخواست بسته شد.' });
  });

export interface PartnerRequestRow {
  id: string;
  partner: { id: string; name: string };
  company: { id: string; name: string };
  program: { id: string; name: string };
  kind: PartnerRequestKind;
  status: PartnerRequestStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PartnerRequestEntry {
  at: string;
  status: PartnerRequestStatus;
  message: string;
  /** Staff only. */
  note?: string;
  by: string;
}

export interface PartnerRequestView extends PartnerRequestRow {
  need: string;
  requestedBy: string;
  history: PartnerRequestEntry[];
  version: number;
  canUpdate: boolean;
}

export interface CompanyPartnersView {
  /** Participant: browse and request; applicant/graduate: own requests only. */
  canBrowse: boolean;
  categories: { id: string; name: string; partners: number }[];
  countries: string[];
  partners: PartnerCard[];
  requests: PartnerRequestRow[];
}
