import { z } from 'zod';

/**
 * Internal CRM (7.3d, P-65; Admin §6.2): a light record of RADAR's own relationships with prospective
 * companies, organizations and institutions, potential partners, supporters and business contacts.
 * Not a commercial CRM: no pipeline values, quotes or sales stages. Shared by authorized admins and
 * coaches with the same access level. Interactions are an append-only history: nothing is edited away.
 */

export const CRM_LIMITS = {
  nameMax: 160,
  textMax: 2000,
  shortMax: 200,
  subjectMax: 160,
  contactsMax: 30,
  documentMb: 10,
  pageSize: 25,
} as const;

const fa = (n: number) => n.toLocaleString('fa-IR');
const text = (label: string, min: number, max: number) => z.string().trim().min(min, `${label} دست‌کم ${fa(min)} نویسه است.`).max(max, `${label} حداکثر ${fa(max)} نویسه است.`);
const optionalText = (label: string, max: number) => z.string().trim().max(max, `${label} حداکثر ${fa(max)} نویسه است.`).optional().default('');
const YMD = /^\d{4}-\d{2}-\d{2}$/;
const ymd = z.string().regex(YMD, 'تاریخ درست نیست.');
const optionalYmd = z.union([ymd, z.literal('')]).optional().default('');

/** The spec's own list of relationship kinds (Admin §6.2). */
export const CRM_CATEGORIES = ['prospect', 'institution', 'partner', 'supporter', 'contact'] as const;
export type CrmCategory = (typeof CRM_CATEGORIES)[number];
export const CRM_CATEGORY_LABELS: Record<CrmCategory, string> = {
  prospect: 'شرکت بالقوه',
  institution: 'سازمان و نهاد',
  partner: 'شریک بالقوه',
  supporter: 'حامی',
  contact: 'مخاطب تجاری',
};

/** Relationship status (P-65 default; the spec only asks for «current status»). */
export const CRM_STATUSES = ['new', 'contacting', 'active', 'on_hold', 'closed'] as const;
export type CrmStatus = (typeof CRM_STATUSES)[number];
export const CRM_STATUS_LABELS: Record<CrmStatus, string> = {
  new: 'تازه',
  contacting: 'در حال گفت‌وگو',
  active: 'رابطه‌ی فعال',
  on_hold: 'متوقف',
  closed: 'بسته‌شده',
};

/** Kinds of history entries; «document» and «change» are written by the system, never typed by hand. */
export const CRM_ENTRY_KINDS = ['note', 'call', 'meeting', 'email', 'document', 'change'] as const;
export type CrmEntryKind = (typeof CRM_ENTRY_KINDS)[number];
export const CRM_LOGGABLE_KINDS = ['note', 'call', 'meeting', 'email'] as const satisfies readonly CrmEntryKind[];
export type CrmLoggableKind = (typeof CRM_LOGGABLE_KINDS)[number];
export const CRM_ENTRY_LABELS: Record<CrmEntryKind, string> = {
  note: 'یادداشت',
  call: 'تماس تلفنی',
  meeting: 'جلسه',
  email: 'ایمیل یا نامه',
  document: 'سند',
  change: 'تغییر',
};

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

export const crmRecordSchema = z.object({
  name: text('نام سازمان یا شخص', 2, CRM_LIMITS.nameMax),
  category: z.enum(CRM_CATEGORIES, 'دسته‌ی رابطه را انتخاب کنید.'),
  status: z.enum(CRM_STATUSES, 'وضعیت را انتخاب کنید.').default('new'),
  /** Responsible person: an admin with companies.manage or a coach. Empty = nobody yet. */
  ownerId: z.union([z.uuid(), z.literal('')]).optional().default(''),
  summary: optionalText('معرفی', CRM_LIMITS.textMax),
  city: optionalText('شهر یا کشور', CRM_LIMITS.shortMax),
  phone,
  email,
  website: url,
  address: optionalText('نشانی', CRM_LIMITS.shortMax),
  nextFollowUp: optionalYmd,
});
export type CrmRecordInput = z.input<typeof crmRecordSchema>;
export const crmRecordUpdateSchema = crmRecordSchema.extend({ version: z.number().int().min(1) });

export const crmContactSchema = z.object({
  name: text('نام', 2, 120),
  title: optionalText('سمت', 120),
  phone,
  email,
  note: optionalText('یادداشت', 500),
});
export const crmContactUpdateSchema = crmContactSchema.extend({ archived: z.boolean().optional().default(false) });

export const crmEntrySchema = z.object({
  kind: z.enum(CRM_LOGGABLE_KINDS, 'نوع ثبت را انتخاب کنید.'),
  subject: text('موضوع', 2, CRM_LIMITS.subjectMax),
  body: optionalText('شرح', CRM_LIMITS.textMax),
  occurredOn: ymd,
  /** Set (or clear with «clear») the next follow-up date in the same step. Empty = leave as it is. */
  nextFollowUp: z.union([ymd, z.literal(''), z.literal('clear')]).optional().default(''),
});

export const crmDocumentQuerySchema = z.object({
  name: z.string().trim().min(1).max(200),
  subject: text('عنوان سند', 2, CRM_LIMITS.subjectMax),
});

export const CRM_DUE = ['overdue', 'week'] as const;
export type CrmDue = (typeof CRM_DUE)[number];
export const crmListQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  category: z.enum(CRM_CATEGORIES).optional().catch(undefined),
  status: z.enum(CRM_STATUSES).optional().catch(undefined),
  /** «me», a user id or «none». */
  owner: z.string().max(40).optional(),
  due: z.enum(CRM_DUE).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).optional().default(1).catch(1),
});
export type CrmListQuery = z.output<typeof crmListQuerySchema>;

export interface CrmPerson { id: string; name: string }

export interface CrmRow {
  id: string;
  name: string;
  category: CrmCategory;
  status: CrmStatus;
  owner: CrmPerson | null;
  city: string;
  /** Gregorian YYYY-MM-DD (Tehran), '' when none. */
  nextFollowUp: string;
  overdue: boolean;
  contacts: number;
  lastActivityAt: string;
}

export interface CrmListView {
  rows: CrmRow[];
  total: number;
  page: number;
  pageSize: number;
  counts: { all: number; mine: number; overdue: number; week: number; byStatus: Record<CrmStatus, number> };
  owners: CrmPerson[];
  canEdit: boolean;
}

export interface CrmContactView { id: string; name: string; title: string; phone: string; email: string; note: string; archived: boolean }

export interface CrmEntryView {
  id: string;
  kind: CrmEntryKind;
  subject: string;
  body: string;
  occurredOn: string;
  actor: string;
  createdAt: string;
  file: { id: string; name: string; size: number } | null;
}

export interface CrmRecordView extends CrmRow {
  summary: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  version: number;
  createdBy: string;
  createdAt: string;
  contactList: CrmContactView[];
  entries: CrmEntryView[];
  owners: CrmPerson[];
  canEdit: boolean;
}
