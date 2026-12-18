import { WORKSPACE_BASE_PATH } from '@radar/contracts';
import { cn } from '@radar/ui';
import Link from 'next/link';
import type { ReactNode } from 'react';

export const COMPANY_BASE = `${WORKSPACE_BASE_PATH.company}/company`;
const TABS = [
  { key: 'profile', label: 'پروفایل شرکت', href: COMPANY_BASE },
  { key: 'team', label: 'اعضای تیم', href: `${COMPANY_BASE}/team` },
  { key: 'application', label: 'درخواست پذیرش', href: `${COMPANY_BASE}/application` },
  { key: 'documents', label: 'مدارک', href: `${COMPANY_BASE}/documents` },
  { key: 'finance', label: 'خرید و پرداخت', href: `${COMPANY_BASE}/finance` },
] as const;
export type CompanyTab = (typeof TABS)[number]['key'];

/** Header of Company Profile & Application (§13.2): title, the section's tabs, and optional actions. */
export function CompanyHeader({ title, subtitle, current, actions }: { title: string; subtitle?: ReactNode; current: CompanyTab; actions?: ReactNode }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold md:text-[28px]">{title}</h1>
          {subtitle ? <p className="mt-1 text-muted">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      <nav aria-label="بخش‌های پروفایل شرکت" className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <div className="flex min-w-max gap-1 border-b border-border">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={t.href}
              aria-current={current === t.key ? 'page' : undefined}
              className={cn(
                '-mb-px inline-flex min-h-11 items-center border-b-2 px-2.5 text-[14.5px] font-medium whitespace-nowrap transition-colors sm:px-3 sm:text-[15px]',
                current === t.key ? 'border-primary text-text-strong' : 'border-transparent text-muted hover:text-text-strong',
              )}
            >
              {t.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
