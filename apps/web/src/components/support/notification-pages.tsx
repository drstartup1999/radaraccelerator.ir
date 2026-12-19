import { DELIVERY_STATUS_LABELS, NOTIFICATION_CHANNEL_LABELS, type DeliveryStatus, type NotificationHistoryView } from '@radar/contracts';
import { Alert, Badge, buttonVariants, Card, cn, StatePanel, Table, TBody, TD, TH, THead, TR } from '@radar/ui';
import { History } from 'lucide-react';
import Link from 'next/link';
import { Failed } from '@/components/finance/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { formatJalaliDateTime, formatNumber } from '@/lib/format';
import { getNotificationHistory, getNotificationSettings } from '@/lib/server-api';
import { SupportHeader } from './admin-pages';
import { NotificationSettings } from './notification-forms';
import { HistoryFilter } from './notification-filter';
import { ADMIN_NOTIFICATIONS, notificationHistoryHref } from './paths';

/** Admin › Support & communications › Notifications (Admin §9.2–9.3; 7.4b, P-70). */
const LEAD = 'متن و کانال اعلان هر رخداد، و سابقه‌ی اعلان‌های فرستاده‌شده. اعلان درون‌برنامه همیشه فرستاده می‌شود؛ پیامک و ایمیل پس از وصل شدن سرویس.';
const TONE: Record<DeliveryStatus, 'success' | 'danger' | 'neutral'> = { sent: 'success', failed: 'danger', skipped: 'neutral' };

function SubNav({ current }: { current: 'settings' | 'history' }) {
  const cls = (on: boolean) => cn('inline-flex min-h-11 items-center rounded-control px-4 text-sm font-medium', on ? 'bg-primary-soft text-link' : 'text-muted hover:bg-surface-2');
  return (
    <nav aria-label="بخش‌های اعلان" className="flex gap-2">
      <Link href={ADMIN_NOTIFICATIONS} className={cls(current === 'settings')} aria-current={current === 'settings' ? 'page' : undefined}>قالب‌ها و کانال‌ها</Link>
      <Link href={notificationHistoryHref({})} className={cls(current === 'history')} aria-current={current === 'history' ? 'page' : undefined}>سابقه‌ی ارسال</Link>
    </nav>
  );
}

export async function NotificationSettingsPage() {
  await requireModule('admin', 'admin.support');
  const v = await getNotificationSettings().catch(() => null);
  const off = v ? (['sms', 'email'] as const).filter((c) => !v.channels[c].live) : [];
  return (
    <div className="space-y-6">
      <SupportHeader title="اعلان‌ها" lead={LEAD} current="notifications" />
      <SubNav current="settings" />
      {v && off.length ? (
        <Alert tone="warning" title={`سرویس ${off.map((c) => NOTIFICATION_CHANNEL_LABELS[c]).join(' و ')} هنوز وصل نشده است`}>
          تا انتخاب و وصل شدن سرویس، فقط اعلان درون‌برنامه فرستاده می‌شود. وضعیت اتصال‌ها در «گزارش‌ها و مدیریت سیستم › تنظیمات سیستم و اتصال‌ها» دیده می‌شود.
        </Alert>
      ) : null}
      {v ? <NotificationSettings v={v} /> : <Failed what="تنظیمات اعلان‌ها" />}
    </div>
  );
}

export async function NotificationHistoryPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireModule('admin', 'admin.support');
  const sp = await searchParams;
  const type = sp.type || undefined;
  const page = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1);
  const v = await getNotificationHistory({ type, page }).catch(() => null);
  return (
    <div className="space-y-6">
      <SupportHeader title="اعلان‌ها" lead={LEAD} current="notifications" />
      <SubNav current="history" />
      {!v ? (
        <Failed what="سابقه‌ی اعلان‌ها" />
      ) : (
        <>
          <HistoryFilter types={v.types} value={type ?? ''} />
          <Card className="min-w-0 overflow-hidden p-0">
            {v.items.length ? (
              <>
                <div className="hidden md:block">
                  <Table aria-label="سابقه‌ی اعلان‌ها">
                    <THead>
                      <tr><TH>زمان</TH><TH>رخداد</TH><TH>گیرنده</TH><TH>درون‌برنامه</TH><TH>پیامک و ایمیل</TH></tr>
                    </THead>
                    <TBody>
                      {v.items.map((r) => (
                        <TR key={r.id} className="align-top">
                          <TD className="whitespace-nowrap">{formatJalaliDateTime(new Date(r.createdAt))}</TD>
                          <TD className="max-w-[320px]"><div className="font-medium text-text-strong">{r.typeLabel}</div><div className="text-[13px] text-muted">{r.title}</div></TD>
                          <TD><div>{r.recipient}</div><div className="text-[12.5px] text-muted">{r.audience === 'company' ? 'عضو شرکت' : 'کارشناس'}</div></TD>
                          <TD className="whitespace-nowrap">{r.readAt ? <Badge tone="success" dot>خوانده شد</Badge> : <Badge tone="neutral" dot>خوانده‌نشده</Badge>}</TD>
                          <TD><Deliveries r={r} /></TD>
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                </div>
                <ul className="divide-y divide-border md:hidden" aria-label="سابقه‌ی اعلان‌ها">
                  {v.items.map((r) => (
                    <li key={r.id} className="space-y-1.5 px-4 py-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-text-strong">{r.typeLabel}</span>
                        {r.readAt ? <Badge tone="success" dot>خوانده شد</Badge> : <Badge tone="neutral" dot>خوانده‌نشده</Badge>}
                      </div>
                      <div className="text-[13px] text-muted">{`${r.recipient} · ${formatJalaliDateTime(new Date(r.createdAt))}`}</div>
                      <Deliveries r={r} />
                    </li>
                  ))}
                </ul>
                <Pager v={v} type={type} />
              </>
            ) : (
              <StatePanel className="py-14" icon={<History aria-hidden />} title={type ? 'اعلانی از این نوع فرستاده نشده است' : 'هنوز اعلانی فرستاده نشده است'} description="وقتی رخدادی برای کسی اعلان بسازد، این‌جا با وضعیت خواندن و ارسال دیده می‌شود." />
            )}
          </Card>
        </>
      )}
    </div>
  );
}

function Deliveries({ r }: { r: NotificationHistoryView['items'][number] }) {
  if (!r.deliveries.length) return <span className="text-[13px] text-muted">—</span>;
  return (
    <ul className="space-y-1">
      {r.deliveries.map((d, i) => (
        <li key={i} className="flex flex-wrap items-center gap-1.5 text-[13px]">
          <Badge tone={TONE[d.status]}>{`${NOTIFICATION_CHANNEL_LABELS[d.channel]}: ${DELIVERY_STATUS_LABELS[d.status]}`}</Badge>
          {d.detail ? <span className="text-muted">{d.detail}</span> : null}
        </li>
      ))}
    </ul>
  );
}

function Pager({ v, type }: { v: NotificationHistoryView; type?: string }) {
  const pages = Math.max(1, Math.ceil(v.total / v.pageSize));
  const cls = cn(buttonVariants({ variant: 'secondary' }), 'min-w-20');
  return (
    <nav aria-label="صفحه‌بندی" className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-3 py-3 text-sm text-muted">
      <span>{formatNumber((v.page - 1) * v.pageSize + 1)} تا {formatNumber(Math.min(v.total, v.page * v.pageSize))} از {formatNumber(v.total)}</span>
      <div className="flex gap-2">
        {v.page > 1 ? <Link href={notificationHistoryHref({ type, page: v.page - 1 })} className={cls}>قبلی</Link> : <span aria-disabled className={cn(cls, 'pointer-events-none opacity-50')}>قبلی</span>}
        {v.page < pages ? <Link href={notificationHistoryHref({ type, page: v.page + 1 })} className={cls}>بعدی</Link> : <span aria-disabled className={cn(cls, 'pointer-events-none opacity-50')}>بعدی</span>}
      </div>
    </nav>
  );
}

