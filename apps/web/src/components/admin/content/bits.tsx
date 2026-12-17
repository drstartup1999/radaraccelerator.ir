import { CONTENT_STATUS_LABELS, MESSAGE_STATUS_LABELS, type ContentStatus, type MessageStatus } from '@radar/contracts';
import { Badge, cn } from '@radar/ui';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { formatNumber } from '@/lib/format';

export const CONTENT_BASE = '/admin/content';
export const NEWS_BASE = `${CONTENT_BASE}/news`;
export const pageEditHref = (key: string) => `${CONTENT_BASE}/pages/${key}`;
export const articleHref = (id: string) => `${NEWS_BASE}/${id}`;

export type ContentTab = 'pages' | 'news' | 'resources' | 'faq' | 'messages' | 'brand';
const TABS: { key: ContentTab; href: string; label: string }[] = [
  { key: 'pages', href: CONTENT_BASE, label: 'صفحه‌ها' },
  { key: 'news', href: NEWS_BASE, label: 'اخبار و بلاگ' },
  { key: 'resources', href: `${CONTENT_BASE}/resources`, label: 'منابع' },
  { key: 'faq', href: `${CONTENT_BASE}/faq`, label: 'سؤالات متداول' },
  { key: 'messages', href: `${CONTENT_BASE}/messages`, label: 'پیام‌ها' },
  { key: 'brand', href: `${CONTENT_BASE}/brand`, label: 'هویت بصری' },
];

/** Title row of Website & Content with its sub-sections as tabs (scrolls sideways on phones). */
export function ContentHeader({ title, subtitle, current, actions, newMessages }: { title: string; subtitle?: ReactNode; current: ContentTab | null; actions?: ReactNode; newMessages?: number }) {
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
        <nav aria-label="بخش‌های وب‌سایت و محتوا" className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <div className="flex min-w-max gap-1 border-b border-border">
            {TABS.map((t) => (
              <Link
                key={t.key}
                href={t.href}
                aria-current={current === t.key ? 'page' : undefined}
                className={cn(
                  '-mb-px inline-flex min-h-11 items-center gap-2 border-b-2 px-3 text-[15px] font-medium whitespace-nowrap transition-colors',
                  current === t.key ? 'border-primary text-text-strong' : 'border-transparent text-muted hover:text-text-strong',
                )}
              >
                {t.label}
                {t.key === 'messages' && newMessages ? (
                  <span className="tabular grid min-w-5 place-items-center rounded-full bg-accent px-1.5 text-xs font-semibold text-on-accent" aria-label={`${formatNumber(newMessages)} پیام تازه`}>
                    {formatNumber(newMessages)}
                  </span>
                ) : null}
              </Link>
            ))}
          </div>
        </nav>
      ) : null}
    </div>
  );
}

const STATUS_TONE: Record<ContentStatus, 'neutral' | 'success' | 'warning'> = { draft: 'neutral', published: 'success', archived: 'warning' };

export function ContentStatusBadge({ status, scheduled }: { status: ContentStatus; scheduled?: boolean }) {
  if (scheduled) return <Badge dot tone="primary" className="whitespace-nowrap">زمان‌بندی‌شده</Badge>;
  return <Badge dot tone={STATUS_TONE[status]} className="whitespace-nowrap">{CONTENT_STATUS_LABELS[status]}</Badge>;
}

const MESSAGE_TONE: Record<MessageStatus, 'accent' | 'neutral' | 'success' | 'warning'> = { new: 'accent', read: 'neutral', answered: 'success', archived: 'warning' };
export function MessageStatusBadge({ status }: { status: MessageStatus }) {
  return <Badge dot tone={MESSAGE_TONE[status]} className="whitespace-nowrap">{MESSAGE_STATUS_LABELS[status]}</Badge>;
}

/** A filter chip row (status with counts). */
export function FilterChips({ items, label }: { items: { href: string; label: string; count?: number; current: boolean }[]; label: string }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={i.current ? 'true' : undefined}
          className={cn(
            'inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors',
            i.current ? 'border-text-strong bg-text-strong text-bg' : 'border-border bg-surface text-text hover:border-border-strong',
          )}
        >
          {i.label}
          {i.count !== undefined ? <span className={cn('tabular text-xs', i.current ? 'text-bg/80' : 'text-muted')}>{formatNumber(i.count)}</span> : null}
        </Link>
      ))}
    </nav>
  );
}
