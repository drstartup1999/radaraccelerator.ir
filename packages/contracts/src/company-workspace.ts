import type { LearningSummary } from './learning.js';
import type { CompanyDecision } from './decisions.js';
import type { RoadmapProgress } from './roadmap.js';
import { z } from 'zod';
import type { LifecyclePosition } from './access.js';
import { mobileSchema, toAsciiDigits } from './auth.js';

/**
 * Company workspace › Dashboard and Company Profile & Team (Company spec §13.1, §13.2 A–B).
 * The profile lives on the company (one authoritative record, §15.E); the lifecycle lives on the
 * enrollment (P-03). Admission application, conditions and documents come in 4.2–4.3 and 5.5.
 */

// ── Profile ───────────────────────────────────────────────────────────────────
const clean = (v: string) => v.replace(/[ \t]+/g, ' ').trim();
const req = (max: number, label: string) =>
  z.string().transform(clean).pipe(z.string().min(2, `${label} را بنویسید.`).max(max, `حداکثر ${max} نویسه.`));
const opt = (max: number) =>
  z
    .string()
    .transform(clean)
    .pipe(z.string().max(max, `حداکثر ${max} نویسه.`))
    .transform((v) => v || null)
    .nullable();
const longOpt = (max: number) =>
  z
    .string()
    .transform((v) => v.trim())
    .pipe(z.string().max(max, `حداکثر ${max} نویسه.`))
    .transform((v) => v || null)
    .nullable();
const digits = (len: number, message: string) =>
  z
    .string()
    .transform((v) => toAsciiDigits(v).replace(/[\s-]/g, ''))
    .pipe(z.string().regex(new RegExp(`^(\\d{${len}})?$`), message))
    .transform((v) => v || null)
    .nullable();

export const LEGAL_KINDS = ['company', 'team'] as const;
export type LegalKind = (typeof LEGAL_KINDS)[number];
export const LEGAL_KIND_LABELS: Record<LegalKind, string> = { company: 'شرکت ثبت‌شده', team: 'تیم یا کسب‌وکار ثبت‌نشده' };

/** The same three answers as the approved application mock-up (1.3). */
export const EXPORT_STATUSES = ['none', 'indirect', 'direct'] as const;
export type ExportStatus = (typeof EXPORT_STATUSES)[number];
export const EXPORT_STATUS_LABELS: Record<ExportStatus, string> = {
  none: 'هنوز صادرات نداشته‌ایم',
  indirect: 'صادرات غیرمستقیم (از طریق واسطه)',
  direct: 'صادرات مستقیم داشته‌ایم',
};

export const companyProfileSchema = z
  .object({
    name: req(120, 'نام شرکت یا تیم'),
    legalKind: z.enum(LEGAL_KINDS),
    nationalId: digits(11, 'شناسه‌ی ملی ۱۱ رقم است.'),
    registrationNo: opt(20),
    foundedYear: z
      .string()
      .transform((v) => toAsciiDigits(v).trim())
      .pipe(z.string().regex(/^(1[34]\d{2})?$/, 'سال شمسی چهاررقمی، مثل ۱۳۹۸.'))
      .transform((v) => v || null)
      .nullable(),
    city: opt(60),
    sector: opt(80),
    products: longOpt(1500),
    businessModel: longOpt(1500),
    domesticMarket: longOpt(1500),
    exportStatus: z.enum(EXPORT_STATUSES).nullable(),
    exportCountries: z.array(z.string().transform(clean).pipe(z.string().min(2).max(40, 'نام کشور حداکثر ۴۰ نویسه.'))).max(15, 'حداکثر ۱۵ کشور.'),
    exportNote: longOpt(1500),
    phone: z
      .string()
      .transform((v) => toAsciiDigits(v).replace(/[\s-]/g, ''))
      .pipe(z.string().regex(/^(0\d{9,10})?$/, 'شماره‌ی تلفن را با پیش‌شماره بنویسید، مثل ۰۳۱۳۲۱۲۳۴۵۶.'))
      .transform((v) => v || null)
      .nullable(),
    email: z
      .string()
      .trim()
      .transform((v) => v || null)
      .pipe(z.email('ایمیل معتبر نیست.').max(120).nullable())
      .nullable(),
    website: z
      .string()
      .trim()
      .transform((v) => v || null)
      .pipe(z.url({ protocol: /^https?$/, message: 'نشانی کامل با https:// بنویسید.' }).max(200).nullable())
      .nullable(),
    address: longOpt(300),
    /** The team member who is the company's contact person (§13.2 A). */
    representativeId: z.uuid().nullable(),
  })
  .superRefine((p, ctx) => {
    if (p.legalKind === 'team' && p.nationalId) ctx.addIssue({ code: 'custom', path: ['nationalId'], message: 'تیم ثبت‌نشده شناسه‌ی ملی ندارد؛ خالی بگذارید.' });
    if (p.exportStatus === 'none' && p.exportCountries.length) ctx.addIssue({ code: 'custom', path: ['exportCountries'], message: 'بدون سابقه‌ی صادرات، کشوری لازم نیست.' });
  });
export type CompanyProfileInput = z.input<typeof companyProfileSchema>;
export type CompanyProfile = z.output<typeof companyProfileSchema>;

export const saveCompanyProfileSchema = z.object({ profile: companyProfileSchema, expectedUpdatedAt: z.iso.datetime({ offset: true }) });

/** Contact details stay editable while the rest of the profile is read-only (applicant, graduated; P-31). */
export const PROFILE_CONTACT_FIELDS = ['phone', 'email', 'website', 'address', 'representativeId'] as const;

export const PROFILE_SECTIONS = [
  { key: 'identity', title: 'هویت و اطلاعات ثبتی', fields: ['name', 'legalKind', 'sector', 'city'] },
  { key: 'activity', title: 'محصولات و فعالیت', fields: ['products', 'businessModel'] },
  { key: 'market', title: 'بازار و صادرات', fields: ['domesticMarket', 'exportStatus'] },
  { key: 'contact', title: 'راه‌های تماس', fields: ['phone', 'address', 'representativeId'] },
] as const satisfies readonly { key: string; title: string; fields: readonly (keyof CompanyProfile)[] }[];
export type ProfileSectionKey = (typeof PROFILE_SECTIONS)[number]['key'];

/** Profile completion: the fields each section needs (P-31). Registered companies also need their national ID. */
export function profileCompletion(p: CompanyProfile): { percent: number; sections: { key: ProfileSectionKey; title: string; done: boolean; missing: number }[] } {
  const filled = (k: keyof CompanyProfile) => {
    const v = p[k];
    return Array.isArray(v) ? v.length > 0 : v !== null && v !== '';
  };
  let total = 0;
  let done = 0;
  const sections = PROFILE_SECTIONS.map((s) => {
    const fields: (keyof CompanyProfile)[] = [...s.fields];
    if (s.key === 'identity' && p.legalKind === 'company') fields.push('nationalId');
    if (s.key === 'market' && (p.exportStatus === 'direct' || p.exportStatus === 'indirect')) fields.push('exportCountries');
    const missing = fields.filter((f) => !filled(f)).length;
    total += fields.length;
    done += fields.length - missing;
    return { key: s.key, title: s.title, done: missing === 0, missing };
  });
  return { percent: Math.round((done / total) * 100), sections };
}

export const EMPTY_PROFILE: Omit<CompanyProfile, 'name'> = {
  legalKind: 'company',
  nationalId: null,
  registrationNo: null,
  foundedYear: null,
  city: null,
  sector: null,
  products: null,
  businessModel: null,
  domesticMarket: null,
  exportStatus: null,
  exportCountries: [],
  exportNote: null,
  phone: null,
  email: null,
  website: null,
  address: null,
  representativeId: null,
};

export interface CompanyProfileView {
  id: string;
  profile: CompanyProfile;
  completion: ReturnType<typeof profileCompletion>;
  /** What the signed-in member may change now (server decides from the module state and team role). */
  edit: 'all' | 'contact' | 'none';
  updatedAt: string;
  updatedBy: { id: string; fullName: string } | null;
}

// ── Team ──────────────────────────────────────────────────────────────────────
export const MEMBER_ROLE_LABELS = { owner: 'مالک حساب', member: 'عضو تیم' } as const;
export type MemberRole = keyof typeof MEMBER_ROLE_LABELS;

const personName = z
  .string()
  .transform((v) => v.replace(/\s+/g, ' ').trim())
  .pipe(z.string().min(3, 'نام و نام خانوادگی را کامل بنویسید.').max(80, 'حداکثر ۸۰ نویسه.'));
const jobTitle = opt(60);

export const addMemberSchema = z.object({ fullName: personName, mobile: mobileSchema, title: jobTitle });
export type AddMemberInput = z.input<typeof addMemberSchema>;
export const updateMemberSchema = z.object({ title: jobTitle });

export interface TeamMember {
  id: string;
  userId: string;
  fullName: string;
  mobile: string;
  title: string | null;
  role: MemberRole;
  isYou: boolean;
  /** The user has not signed in yet. */
  pending: boolean;
  addedAt: string;
}
export interface TeamView {
  members: TeamMember[];
  canManage: boolean;
  max: number;
}
/** A company team is small; a hard cap keeps the add form from becoming a mailing list (P-32). */
export const MAX_TEAM_MEMBERS = 15;

// ── Dashboard ─────────────────────────────────────────────────────────────────
export interface DashboardNextStep {
  title: string;
  text: string;
  cta: { label: string; href: string } | null;
}
export interface CompanyDashboard {
  company: { id: string; name: string };
  position: LifecyclePosition;
  you: { fullName: string; role: MemberRole };
  completion: ReturnType<typeof profileCompletion>;
  teamCount: number;
  program: {
    id: string;
    title: string;
    slug: string;
    startsOn: string | null;
    endsOn: string | null;
    applyUntil: string | null;
  } | null;
  /** Admission stages of the program, in order, as the company may see them (names only, never scores, P-38). */
  stages: { kind: string; label: string; state: 'done' | 'current' | 'upcoming' }[];
  /** Follow-up requests from staff still waiting for the company's answer. */
  openRequests: number;
  /** The announced admission decision of the program (P-41). */
  decision: CompanyDecision | null;
  /** A participant's roadmap at a glance (6.1, P-42); null before acceptance or until it exists. */
  roadmap: { currentPhase: string | null; phases: number; progress: RoadmapProgress } | null;
  /** A participant's tasks at a glance (6.1b, P-43): what it owes and the nearest deadline. */
  tasks: { open: number; revision: number; submitted: number; overdue: number; next: { id: string; title: string; dueOn: string | null } | null } | null;
  /** Periodic reports the participant owes (P-44): not sent or to revise, overdue, and the nearest one. */
  reports: { owed: number; overdue: number; next: { key: string; title: string; dueOn: string } | null } | null;
  /** Learning progress of a participant or graduate (P-46). */
  learning: LearningSummary | null;
  coaches: { id: string; fullName: string }[];
  /** Programs open for applications (shown at level 1). */
  openPrograms: { id: string; title: string; slug: string; applyUntil: string | null }[];
  history: { at: string; label: string }[];
  graduatedAt: string | null;
  steps: (DashboardNextStep & { key: string; done: boolean })[];
}
