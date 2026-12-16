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

/** Admin modules that a permission profile can grant (Admin spec §5.3). */
export const ADMIN_PERMISSIONS = [
  'programs.view', 'programs.manage',
  'users.view', 'users.manage',
  'companies.view', 'companies.manage',
  'content.view', 'content.manage',
  'finance.view', 'finance.manage',
  'support.view', 'support.manage',
  'reports.view', 'system.manage',
] as const;
export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];
