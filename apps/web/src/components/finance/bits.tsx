import { DISCOUNT_STATE_LABELS, OFFERING_STATUS_LABELS, type DiscountState, type OfferingStatus } from '@radar/contracts';
import { Badge, Card, cn } from '@radar/ui';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { formatToman } from '@/lib/format';
import { FINANCE_BASE, FINANCE_DISCOUNTS, FINANCE_ORDERS, FINANCE_PAYMENTS, FINANCE_PRICING, FINANCE_REPORTS, FINANCE_SETTINGS } from './paths';

export const day = (iso: string) => new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'medium', timeZone: 'Asia/Tehran' }).format(new Date(iso));
export const ymdLabel = (ymd: string) => new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${ymd}T00:00:00Z`));
export const price = (irr: number | null) => (irr === null ? 'بدون قیمت' : formatToman(irr));

type Tab = 'overview' | 'orders' | 'payments' | 'reports' | 'pricing' | 'discounts' | 'settings';

/** Title row and section tabs of Admin › Finance & Payments. */
export function FinanceHeader({ title, lead, current, actions }: { title: string; lead: string; current: Tab; actions?: ReactNode }) {
  const tabs: { key: Tab; label: string; href: string }[] = [
    { key: 'overview', label: 'خلاصه', href: FINANCE_BASE },
    { key: 'orders', label: 'سفارش‌ها', href: FINANCE_ORDERS },
    { key: 'payments', label: 'تراکنش‌ها', href: FINANCE_PAYMENTS },
    { key: 'reports', label: 'گزارش‌ها', href: FINANCE_REPORTS },
    { key: 'pricing', label: 'قیمت دوره‌ها', href: FINANCE_PRICING },
    { key: 'discounts', label: 'کدهای تخفیف', href: FINANCE_DISCOUNTS },
    { key: 'settings', label: 'مالیات و درگاه پرداخت', href: FINANCE_SETTINGS },
  ];
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold md:text-[28px]">{title}</h1>
          <p className="mt-1 max-w-3xl text-muted">{lead}</p>
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      <nav aria-label="بخش‌های مالی و پرداخت‌ها" className="flex gap-1 overflow-x-auto border-b border-border">
        {tabs.map((t) => (
          <Link key={t.key} href={t.href} aria-current={current === t.key ? 'page' : undefined} className={cn('-mb-px flex h-11 shrink-0 items-center border-b-2 px-3 text-[14.5px] transition-colors', current === t.key ? 'border-primary font-semibold text-text-strong' : 'border-transparent text-muted hover:text-text')}>
            {t.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

export function Failed({ what }: { what: string }) {
  return (
    <Card role="alert" className="px-6 py-14 text-center">
      <div className="font-semibold text-text-strong">{what} بارگذاری نشد</div>
      <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
    </Card>
  );
}

export function OfferingBadge({ status }: { status: OfferingStatus }) {
  const tone = status === 'on_sale' ? 'success' : status === 'paused' ? 'warning' : 'neutral';
  return <Badge dot tone={tone}>{OFFERING_STATUS_LABELS[status]}</Badge>;
}

export function DiscountBadge({ state }: { state: DiscountState }) {
  const tone = state === 'active' ? 'success' : state === 'scheduled' ? 'primary' : state === 'inactive' ? 'neutral' : 'warning';
  return <Badge dot tone={tone}>{DISCOUNT_STATE_LABELS[state]}</Badge>;
}
