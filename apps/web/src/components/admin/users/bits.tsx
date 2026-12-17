import { ROLE_LABELS, USER_STATUS_LABELS, type AdminUserRow, type Role, type UserStatus } from '@radar/contracts';
import { Badge, cn } from '@radar/ui';
import Link from 'next/link';
import type { ReactNode } from 'react';

export const USERS_BASE = '/admin/users';
export const PROFILES_BASE = '/admin/users/profiles';

export function StatusBadge({ status }: { status: UserStatus }) {
  const tone = status === 'active' ? 'success' : status === 'archived' ? 'warning' : 'neutral';
  return <Badge dot tone={tone}>{USER_STATUS_LABELS[status]}</Badge>;
}

const ROLE_ORDER: Role[] = ['super_admin', 'admin', 'council', 'coach', 'mentor', 'evaluator', 'company_member'];

/** «مدیر · مدیر مالی»، «کوچ و منتور»، «شرکت / تیم · نام شرکت». */
export function roleSummary(u: Pick<AdminUserRow, 'roles' | 'profiles' | 'company'>): string {
  const roles = [...u.roles].sort((a, b) => ROLE_ORDER.indexOf(a) - ROLE_ORDER.indexOf(b));
  if (!roles.length) return 'بدون نقش';
  const names = roles.map((r) => ROLE_LABELS[r]);
  const main = names.length > 1 ? `${names.slice(0, -1).join('، ')} و ${names.at(-1)}` : names[0]!;
  if (roles.includes('admin') && !roles.includes('super_admin')) {
    return u.profiles.length ? `${main} · ${u.profiles.map((p) => p.name).join('، ')}` : `${main} · بدون پروفایل مجوز`;
  }
  if (roles.includes('company_member') && u.company) return `${main} · ${u.company.name}`;
  return main;
}

/** Page title row of the Users & Access section, with its two sub-pages as tabs. */
export function UsersSectionHeader({ title, subtitle, current, actions }: { title: string; subtitle?: ReactNode; current: 'users' | 'profiles' | null; actions?: ReactNode }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold md:text-[28px]">{title}</h1>
          {subtitle ? <p className="mt-1 text-muted">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      {current ? (
        <nav aria-label="بخش‌های کاربران و دسترسی‌ها" className="flex gap-1 border-b border-border">
          {[
            { key: 'users', href: USERS_BASE, label: 'کاربران' },
            { key: 'profiles', href: PROFILES_BASE, label: 'پروفایل‌های مجوز' },
          ].map((t) => (
            <Link
              key={t.key}
              href={t.href}
              aria-current={current === t.key ? 'page' : undefined}
              className={cn(
                '-mb-px inline-flex min-h-11 items-center border-b-2 px-3 text-[15px] font-medium transition-colors',
                current === t.key ? 'border-primary text-text-strong' : 'border-transparent text-muted hover:text-text-strong',
              )}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      ) : null}
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-link hover:underline">
      <svg viewBox="0 0 24 24" className="size-4" aria-hidden fill="none"><path d="m9 18 6-6-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      {children}
    </Link>
  );
}
