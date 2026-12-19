import type { NotificationView, WorkspaceKey } from '@radar/contracts';
import { buttonVariants, Card, cn, StatePanel } from '@radar/ui';
import { BellOff, ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { getMe, getNotifications } from '@/lib/server-api';
import { formatJalaliDateTime, formatNumber } from '@/lib/format';
import { redirect } from 'next/navigation';
import { MarkAllRead, MarkReadLink } from './page-actions';
import { audienceOf, notificationsHref, notificationTarget } from './paths';

/** «همه‌ی اعلان‌ها» in every workspace (7.4a, P-69): newest first, an unread filter, pages of 20. */
export async function NotificationsPage({ ws, searchParams }: { ws: WorkspaceKey; searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await getMe();
  if (!me) redirect('/login');
  const sp = await searchParams;
  const unread = sp.unread === '1';
  const page = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1);
  const data = await getNotifications(audienceOf(ws), { page, unread }).catch(() => null);
  const tab = (active: boolean) => cn('inline-flex min-h-11 items-center rounded-control px-4 text-sm font-medium', active ? 'bg-primary-soft text-link' : 'text-muted hover:bg-surface-2');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold md:text-[28px]">اعلان‌ها</h1>
          <p className="mt-1 text-muted">رخدادهایی که به شما مربوط است: وظیفه‌ها، جلسه‌ها، تیکت‌ها، پذیرش و پرداخت‌ها.</p>
        </div>
        {data?.unread ? <MarkAllRead ws={ws} /> : null}
      </div>
      <nav aria-label="فیلتر اعلان‌ها" className="flex gap-2">
        <Link href={notificationsHref(ws)} className={tab(!unread)} aria-current={!unread ? 'page' : undefined}>همه</Link>
        <Link href={notificationsHref(ws, { unread: true })} className={tab(unread)} aria-current={unread ? 'page' : undefined}>
          {`خوانده‌نشده${data?.unread ? ` (${formatNumber(data.unread)})` : ''}`}
        </Link>
      </nav>
      <Card className="min-w-0 overflow-hidden p-0">
        {!data ? (
          <div role="alert" className="px-6 py-14 text-center">
            <div className="font-semibold text-text-strong">اعلان‌ها بارگذاری نشد</div>
            <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
          </div>
        ) : data.items.length ? (
          <>
            <ul className="divide-y divide-border" aria-label="اعلان‌ها">
              {data.items.map((n) => <Item key={n.id} ws={ws} n={n} />)}
            </ul>
            <Pager ws={ws} unread={unread} page={data.page} pageSize={data.pageSize} total={data.total} />
          </>
        ) : (
          <StatePanel className="py-14" icon={<BellOff aria-hidden />} title={unread ? 'اعلان خوانده‌نشده‌ای ندارید' : 'هنوز اعلانی ندارید'} description={unread ? 'همه‌ی اعلان‌ها را خوانده‌اید.' : 'وقتی کاری به شما مربوط شود، این‌جا و در زنگوله‌ی بالای صفحه دیده می‌شود.'} />
        )}
      </Card>
    </div>
  );
}

function Item({ ws, n }: { ws: WorkspaceKey; n: NotificationView }) {
  const href = notificationTarget(ws, n);
  const body = (
    <>
      <span className={cn('mt-2 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-primary')} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className={cn('block text-text-strong', !n.read && 'font-semibold')}>{n.title}{n.read ? null : <span className="sr-only"> (خوانده‌نشده)</span>}</span>
        <span className="mt-0.5 block text-sm leading-7 text-muted">{n.body}</span>
        <span className="mt-0.5 block text-[12.5px] text-muted">{formatJalaliDateTime(new Date(n.createdAt))}</span>
      </span>
      {href ? <ChevronLeft className="mt-2 size-4 shrink-0 text-muted" aria-hidden /> : null}
    </>
  );
  const cls = cn('flex gap-3 px-5 py-4', !n.read && 'bg-primary-soft/40');
  return <li>{href ? <MarkReadLink id={n.id} read={n.read} href={href} className={cn(cls, 'hover:bg-surface-2')}>{body}</MarkReadLink> : <div className={cls}>{body}</div>}</li>;
}

function Pager({ ws, unread, page, pageSize, total }: { ws: WorkspaceKey; unread: boolean; page: number; pageSize: number; total: number }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const cls = cn(buttonVariants({ variant: 'secondary' }), 'min-w-20');
  return (
    <nav aria-label="صفحه‌بندی" className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-3 py-3 text-sm text-muted">
      <span>{formatNumber((page - 1) * pageSize + 1)} تا {formatNumber(Math.min(total, page * pageSize))} از {formatNumber(total)}</span>
      <div className="flex gap-2">
        {page > 1 ? <Link href={notificationsHref(ws, { unread, page: page - 1 })} className={cls}>قبلی</Link> : <span aria-disabled className={cn(cls, 'pointer-events-none opacity-50')}>قبلی</span>}
        {page < pages ? <Link href={notificationsHref(ws, { unread, page: page + 1 })} className={cls}>بعدی</Link> : <span aria-disabled className={cn(cls, 'pointer-events-none opacity-50')}>بعدی</span>}
      </div>
    </nav>
  );
}
