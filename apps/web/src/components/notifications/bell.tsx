'use client';

import type { NotificationSummary, NotificationView, WorkspaceKey } from '@radar/contracts';
import { cn } from '@radar/ui';
import { Bell, BellOff, CheckCheck } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client-api';
import { formatJalaliDateTime, formatNumber } from '@/lib/format';
import { audienceOf, notificationsHref, notificationTarget } from './paths';

/** The header bell (7.4a, P-69): unread count, the latest few, mark as read. Refreshes on navigation and every minute. */
export function NotificationBell({ ws }: { ws: WorkspaceKey }) {
  const audience = audienceOf(ws);
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<NotificationSummary | null>(null);
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  const load = useCallback(async () => {
    try {
      setData(await api<NotificationSummary>(`/me/notifications/summary?audience=${audience}`));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [audience]);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 60_000);
    return () => clearInterval(t);
  }, [load, pathname]);
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function openOne(n: NotificationView) {
    const href = notificationTarget(ws, n);
    if (!n.read) {
      setData((d) => (d ? { unread: Math.max(0, d.unread - 1), latest: d.latest.map((x) => (x.id === n.id ? { ...x, read: true } : x)) } : d));
      await api(`/me/notifications/${n.id}/read`, { method: 'POST' }).catch(() => undefined);
    }
    if (href) router.push(href);
  }

  async function readAll() {
    setData((d) => (d ? { unread: 0, latest: d.latest.map((x) => ({ ...x, read: true })) } : d));
    await api(`/me/notifications/read-all?audience=${audience}`, { method: 'POST' }).catch(() => void load());
  }

  const unread = data?.unread ?? 0;
  const label = unread ? `اعلان‌ها، ${formatNumber(unread)} خوانده‌نشده` : 'اعلان‌ها';
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={label}
        title="اعلان‌ها"
        className="relative grid size-10 place-items-center rounded-control text-muted hover:bg-surface-2 hover:text-text"
      >
        <Bell className="size-5" aria-hidden />
        {unread ? (
          <span className="absolute -end-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[11px] font-bold leading-none text-black" aria-hidden>
            {unread > 99 ? '۹۹+' : formatNumber(unread)}
          </span>
        ) : null}
      </button>
      {open ? (
        <div role="dialog" aria-label="اعلان‌ها" className="fixed inset-x-3 top-[calc(var(--header-h)+4px)] z-40 rounded-card border border-border bg-surface shadow-pop sm:absolute sm:inset-x-auto sm:end-0 sm:top-12 sm:w-[380px]">
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <span className="font-semibold text-text-strong">اعلان‌ها</span>
            {unread ? (
              <button type="button" onClick={() => void readAll()} className="inline-flex min-h-9 items-center gap-1.5 rounded-control px-2 text-[13px] font-medium text-link hover:bg-surface-2">
                <CheckCheck className="size-4" aria-hidden />
                همه خوانده شد
              </button>
            ) : null}
          </div>
          {failed && !data ? (
            <p role="alert" className="px-4 py-8 text-center text-sm text-muted">اعلان‌ها بارگذاری نشد. کمی بعد دوباره امتحان کنید.</p>
          ) : !data ? (
            <div className="space-y-3 px-4 py-4" aria-busy="true" aria-label="در حال بارگذاری">
              {[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-control bg-surface-2" />)}
            </div>
          ) : data.latest.length ? (
            <ul className="max-h-[min(60vh,420px)] divide-y divide-border overflow-y-auto">
              {data.latest.map((n) => (
                <li key={n.id}>
                  <button type="button" onClick={() => void openOne(n)} className={cn('flex w-full gap-3 px-4 py-3 text-start hover:bg-surface-2', !n.read && 'bg-primary-soft/40')}>
                    <span className={cn('mt-2 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-primary')} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className={cn('block text-sm text-text-strong', !n.read && 'font-semibold')}>{n.title}{n.read ? '' : <span className="sr-only"> (خوانده‌نشده)</span>}</span>
                      <span className="mt-0.5 block text-[13px] leading-6 text-muted">{n.body}</span>
                      <span className="mt-0.5 block text-[12px] text-muted">{formatJalaliDateTime(new Date(n.createdAt))}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <BellOff className="size-6 text-muted" aria-hidden />
              <span className="text-sm text-muted">هنوز اعلانی ندارید.</span>
            </div>
          )}
          <div className="border-t border-border p-2">
            <Link href={notificationsHref(ws)} className="flex min-h-11 items-center justify-center rounded-control text-sm font-medium text-link hover:bg-surface-2">همه‌ی اعلان‌ها</Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
