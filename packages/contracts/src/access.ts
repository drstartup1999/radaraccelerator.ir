/** Platform roles (docs/architecture/erd.md, ROLE_ASSIGNMENT). */
export const ROLES = ['company_member', 'coach', 'mentor', 'evaluator', 'council', 'admin', 'super_admin'] as const;
export type Role = (typeof ROLES)[number];

/** Which roles may enter which workspace. Evaluators share the Mentor & Evaluator workspace. */
export const WORKSPACE_ROLES = {
  company: ['company_member'],
  coach: ['coach'],
  mentor: ['mentor', 'evaluator'],
  council: ['council'],
  admin: ['admin', 'super_admin'],
} as const satisfies Record<string, readonly Role[]>;

/** Access states of a module or feature (Company spec §15.A). */
export const ACCESS_STATES = ['active', 'limited', 'preview', 'locked', 'archived', 'hidden'] as const;
export type AccessState = (typeof ACCESS_STATES)[number];

/** Company lifecycle, held on Enrollment (company × program). */
export const LIFECYCLE_LEVELS = ['registered', 'applicant', 'accepted'] as const;
export type LifecycleLevel = (typeof LIFECYCLE_LEVELS)[number];
export const LIFECYCLE_SUB_STATUSES = ['active', 'graduated', 'rejected', 'withdrawn'] as const;
export type LifecycleSubStatus = (typeof LIFECYCLE_SUB_STATUSES)[number];

/** The four positions the Company workspace gates on. */
export type LifecyclePosition = 'registered' | 'applicant' | 'participant' | 'graduated';

export const LIFECYCLE_POSITION_LABEL: Record<LifecyclePosition, string> = {
  registered: 'سطح ۱ — ثبت‌نام‌شده',
  applicant: 'سطح ۲ — متقاضی در حال ارزیابی',
  participant: 'سطح ۳ — شرکت‌کننده‌ی فعال',
  graduated: 'سطح ۳ — فارغ‌التحصیل',
};

/**
 * Admin permissions a profile can grant (Admin spec §5.3), as `<area>.<level>`.
 * Levels: `view` (see), `manage` (create, edit, archive), and one named sensitive action where the
 * spec asks for explicit authorization. Finer create/edit levels are added per module as each module
 * is built (P-16). Any permission in an area implies `<area>.view`.
 */
export const ADMIN_PERMISSIONS = [
  'programs.view', 'programs.manage',
  'users.view', 'users.manage', 'users.permissions',
  'companies.view', 'companies.manage',
  'content.view', 'content.manage', 'content.brand',
  'finance.view', 'finance.manage', 'finance.configure', 'finance.refund', 'finance.export',
  'support.view', 'support.manage',
  'reports.view', 'reports.export',
  'templates.view', 'templates.manage',
  'system.manage',
  'backup.manage',
] as const;
export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

export type PermissionLevel = 'view' | 'manage' | 'sensitive';

/** Areas and their levels, in the order the permission matrix shows them. */
export const PERMISSION_AREAS: {
  key: string;
  label: string;
  levels: Partial<Record<PermissionLevel, { permission: AdminPermission; label: string }>>;
  /** Further sensitive actions of the area, each granted on its own (shown as extra rows of the matrix). */
  extra?: { permission: AdminPermission; label: string }[];
}[] = [
  { key: 'programs', label: 'برنامه‌ها و فعالیت‌ها', levels: { view: { permission: 'programs.view', label: 'دیدن' }, manage: { permission: 'programs.manage', label: 'مدیریت' } } },
  { key: 'users', label: 'کاربران و دسترسی‌ها', levels: { view: { permission: 'users.view', label: 'دیدن' }, manage: { permission: 'users.manage', label: 'مدیریت' }, sensitive: { permission: 'users.permissions', label: 'تغییر نقش مدیر و مجوزها' } } },
  { key: 'companies', label: 'شرکت‌ها و CRM', levels: { view: { permission: 'companies.view', label: 'دیدن' }, manage: { permission: 'companies.manage', label: 'مدیریت' } } },
  { key: 'content', label: 'وب‌سایت و محتوا', levels: { view: { permission: 'content.view', label: 'دیدن' }, manage: { permission: 'content.manage', label: 'مدیریت' }, sensitive: { permission: 'content.brand', label: 'تغییر هویت بصری' } } },
  { key: 'finance', label: 'مالی و پرداخت‌ها', levels: { view: { permission: 'finance.view', label: 'دیدن' }, manage: { permission: 'finance.manage', label: 'مدیریت' }, sensitive: { permission: 'finance.configure', label: 'تنظیم درگاه پرداخت و مالیات' } }, extra: [{ permission: 'finance.refund', label: 'استرداد وجه' }, { permission: 'finance.export', label: 'خروجی گرفتن از سوابق مالی' }] },
  { key: 'support', label: 'پشتیبانی و ارتباطات', levels: { view: { permission: 'support.view', label: 'دیدن' }, manage: { permission: 'support.manage', label: 'مدیریت' } } },
  { key: 'reports', label: 'گزارش‌ها و تحلیل', levels: { view: { permission: 'reports.view', label: 'دیدن' }, sensitive: { permission: 'reports.export', label: 'خروجی گرفتن' } } },
  { key: 'templates', label: 'قالب‌ها', levels: { view: { permission: 'templates.view', label: 'دیدن' }, manage: { permission: 'templates.manage', label: 'مدیریت' } } },
  { key: 'system', label: 'مدیریت سیستم', levels: { manage: { permission: 'system.manage', label: 'مدیریت' } } },
  { key: 'backup', label: 'پشتیبان‌گیری و بازیابی', levels: { sensitive: { permission: 'backup.manage', label: 'پشتیبان‌گیری و بازیابی' } } },
];

/** Every permission the given set grants once implications are applied (any level in an area implies its view). */
export function expandPermissions(granted: Iterable<string>): AdminPermission[] {
  const set = new Set<AdminPermission>();
  for (const p of granted) {
    if (!(ADMIN_PERMISSIONS as readonly string[]).includes(p)) continue;
    set.add(p as AdminPermission);
    const view = `${p.split('.')[0]}.view`;
    if ((ADMIN_PERMISSIONS as readonly string[]).includes(view)) set.add(view as AdminPermission);
  }
  return ADMIN_PERMISSIONS.filter((p) => set.has(p));
}

export const ROLE_LABELS: Record<Role, string> = {
  company_member: 'شرکت / تیم',
  coach: 'کوچ',
  mentor: 'منتور',
  evaluator: 'ارزیاب',
  council: 'شورای راهبردی',
  admin: 'مدیر',
  super_admin: 'مدیر کل',
};
