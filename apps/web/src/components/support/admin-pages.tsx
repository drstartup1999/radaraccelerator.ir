import { ADMIN_TICKET_FILTER_LABELS, ADMIN_TICKET_FILTERS, ADMIN_TICKET_SORTS, TICKET_PRIORITIES, type AdminTicketFilter, type AdminTicketsPage, type AdminTicketView, type TicketEventKind } from '@radar/contracts';
import { Alert, buttonVariants, Card, cn, StatePanel, StatTile, Table, TBody, TD, TH, THead, TR } from '@radar/ui';
import { AlertTriangle, Building2, ChevronLeft, Inbox, MessageSquareReply, SearchX, Star, UserRoundX } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { companyHref } from '@/components/admin/companies/bits';
import { BackLink } from '@/components/admin/users/bits';
import { Failed } from '@/components/finance/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { formatNumber, toPersianDigits } from '@/lib/format';
import { ApiError, getAdminTicket, getAdminTickets } from '@/lib/server-api';
import { TicketControls, StaffReply, TicketFilters } from './admin-forms';
import { Facts, PriorityBadge, TicketStatusBadge, TicketThread, when } from './bits';
import { ADMIN_ANNOUNCEMENTS, ADMIN_NOTIFICATIONS, ADMIN_SUPPORT, ADMIN_SUPPORT_CATEGORIES, ADMIN_SUPPORT_HOURS, ADMIN_SUPPORT_REPORT, ADMIN_SUPPORT_RESPONSES, adminTicketFileHref, adminTicketHref } from './paths';

export type SupportTab = 'tickets' | 'report' | 'responses' | 'categories' | 'hours' | 'notifications' | 'announcements';

/** Title, lead and the tabs of Admin › Support (7.2a–b). */
export function SupportHeader({ title, lead, current }: { title: string; lead: string; current: SupportTab }) {
  const tabs: { key: SupportTab; label: string; href: string }[] = [
    { key: 'tickets', label: 'تیکت‌ها', href: ADMIN_SUPPORT },
    { key: 'report', label: 'گزارش عملکرد', href: ADMIN_SUPPORT_REPORT },
    { key: 'responses', label: 'پاسخ‌های آماده', href: ADMIN_SUPPORT_RESPONSES },
    { key: 'categories', label: 'دسته‌ها', href: ADMIN_SUPPORT_CATEGORIES },
    { key: 'hours', label: 'ساعات کاری', href: ADMIN_SUPPORT_HOURS },
    { key: 'notifications', label: 'اعلان‌ها', href: ADMIN_NOTIFICATIONS },
    { key: 'announcements', label: 'اطلاعیه‌ها', href: ADMIN_ANNOUNCEMENTS },
  ];
  return (
    <div className="space-y-5">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">{title}</h1>
        <p className="mt-1 max-w-3xl text-muted">{lead}</p>
      </div>
      <nav aria-label="بخش‌های پشتیبانی" className="flex gap-1 overflow-x-auto border-b border-border">
        {tabs.map((t) => (
          <Link key={t.key} href={t.href} aria-current={t.key === current ? 'page' : undefined} className={cn('-mb-px inline-flex min-h-11 shrink-0 items-center whitespace-nowrap border-b-2 px-3 text-[15px]', t.key === current ? 'border-primary font-semibold text-text-strong' : 'border-transparent text-muted hover:text-text')}>
            {t.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

/** Admin › «پشتیبانی و ارتباطات» › tickets (Admin §9.1; Support & Ticketing spec; 7.2a, P-60). */

const UUID = /^[0-9a-f-]{36}$/i;
const n = (v: number) => toPersianDigits(String(v));
type Search = { q?: string; filter?: string; priority?: string; category?: string; company?: string; assignee?: string; sort?: string; page?: string };

function clean(sp: Search) {
  const pick = <T extends string>(v: string | undefined, list: readonly T[]) => ((list as readonly string[]).includes(v ?? '') ? (v as T) : undefined);
  return {
    q: sp.q?.trim().slice(0, 80) || undefined,
    filter: pick(sp.filter, ADMIN_TICKET_FILTERS),
    priority: pick(sp.priority, TICKET_PRIORITIES),
    category: sp.category && UUID.test(sp.category) ? sp.category : undefined,
    company: sp.company && UUID.test(sp.company) ? sp.company : undefined,
    assignee: sp.assignee && UUID.test(sp.assignee) ? sp.assignee : undefined,
    sort: pick(sp.sort, ADMIN_TICKET_SORTS),
    page: Math.min(1000, Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1)),
  };
}
type Clean = ReturnType<typeof clean>;

function hrefWith(q: Clean, over: Partial<Clean>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...q, page: undefined, ...over })) if (v !== undefined && v !== '' && !(k === 'page' && v === 1)) sp.set(k, String(v));
  return sp.size ? `${ADMIN_SUPPORT}?${sp}` : ADMIN_SUPPORT;
}

export async function AdminSupportPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireModule('admin', 'admin.support');
  const q = clean(await searchParams);
  const data = await getAdminTickets(q).catch(() => null);
  const filter: AdminTicketFilter = q.filter ?? 'active';
  return (
    <div className="space-y-6">
      <SupportHeader title="پشتیبانی و تیکت‌ها" lead="تیکت‌های شرکت‌ها، پاسخ و یادداشت داخلی، سپردن به کارشناس، اولویت و وضعیت. شرکت‌ها یادداشت‌های داخلی و سابقه‌ی مدیریتی را نمی‌بینند." current="tickets" />
      {data?.company ? (
        <Alert tone="info" icon={<Building2 aria-hidden />} title={`تیکت‌های ${data.company.name}`} action={<Link href={hrefWith(q, { company: undefined })} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>همه‌ی شرکت‌ها</Link>}>
          <Link href={companyHref(data.company.id)} className="text-link hover:underline">پرونده‌ی شرکت</Link>
        </Alert>
      ) : null}
      {data ? (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <StatTile label="منتظر پاسخ پشتیبانی" value={formatNumber(data.counts.awaiting)} hint="آخرین پیام از شرکت است" marker={<MessageSquareReply className="size-4" aria-hidden />} />
          <StatTile label="بدون مسئول" value={formatNumber(data.counts.unassigned)} hint="در صف عمومی" marker={<UserRoundX className="size-4" aria-hidden />} />
          <StatTile label="فوری" value={formatNumber(data.counts.urgent)} hint="تیکت جاری با اولویت فوری" marker={<AlertTriangle className="size-4" aria-hidden />} />
          <StatTile label="به من سپرده شده" value={formatNumber(data.counts.mine)} hint={`از ${formatNumber(data.counts.active)} تیکت جاری`} marker={<Inbox className="size-4" aria-hidden />} />
        </div>
      ) : null}
      <Card className="min-w-0 overflow-hidden p-0">
        <nav aria-label="نمای تیکت‌ها" className="flex gap-1 overflow-x-auto border-b border-border px-2">
          {ADMIN_TICKET_FILTERS.map((f) => {
            const on = f === filter;
            const count = data ? ({ active: data.counts.active, unassigned: data.counts.unassigned, mine: data.counts.mine, awaiting: data.counts.awaiting } as Partial<Record<AdminTicketFilter, number>>)[f] : undefined;
            return (
              <Link
                key={f}
                href={hrefWith(q, { filter: f === 'active' ? undefined : f })}
                aria-current={on ? 'page' : undefined}
                className={cn('-mb-px inline-flex min-h-12 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 text-[14.5px]', on ? 'border-primary font-semibold text-text-strong' : 'border-transparent text-muted hover:text-text')}
              >
                {ADMIN_TICKET_FILTER_LABELS[f]}
                {count ? <span className="rounded-full bg-surface-2 px-2 text-xs tabular">{formatNumber(count)}</span> : null}
              </Link>
            );
          })}
        </nav>
        {data ? <TicketFilters categories={data.categories} agents={data.agents} /> : null}
        <div className="border-t border-border">{data ? <TicketsTable data={data} q={q} /> : <Failed what="فهرست تیکت‌ها" />}</div>
      </Card>
    </div>
  );
}

function TicketsTable({ data, q }: { data: AdminTicketsPage; q: Clean }) {
  if (!data.items.length) {
    const filtered = !!(q.q || q.priority || q.category || q.assignee || (q.filter && q.filter !== 'all'));
    return filtered ? (
      <StatePanel className="py-14" icon={<SearchX aria-hidden />} title="تیکتی در این نما نیست" description={q.filter === undefined && !q.q ? 'همه‌ی تیکت‌های جاری پاسخ گرفته و بسته شده‌اند.' : 'جست‌وجو یا فیلترها را تغییر دهید.'} action={<Link href={hrefWith({ page: 1 } as Clean, { filter: 'all', company: q.company })} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>همه‌ی تیکت‌ها</Link>} />
    ) : (
      <StatePanel className="py-14" icon={<Inbox aria-hidden />} title="هنوز تیکتی ثبت نشده است" description="وقتی شرکتی از «پشتیبانی» تیکت ثبت کند، این‌جا دیده می‌شود." />
    );
  }
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const cls = cn(buttonVariants({ variant: 'secondary' }), 'min-w-20');
  return (
    <>
      <div className="hidden lg:block">
        <Table aria-label="تیکت‌ها">
          <THead>
            <tr>
              <TH>تیکت</TH>
              <TH>شرکت</TH>
              <TH>اولویت</TH>
              <TH>وضعیت</TH>
              <TH>کارشناس</TH>
              <TH>آخرین فعالیت</TH>
              <TH><span className="sr-only">باز کردن</span></TH>
            </tr>
          </THead>
          <TBody>
            {data.items.map((t) => (
              <TR key={t.id} className="group relative hover:bg-surface-2/60">
                <TD className="max-w-[340px]">
                  <Link href={adminTicketHref(t.id)} className="line-clamp-2 font-medium text-text-strong after:absolute after:inset-0 hover:underline">
                    {t.awaitingSupport ? <span className="me-1.5 inline-block size-2 rounded-full bg-primary align-middle" aria-label="منتظر پاسخ" /> : null}
                    {t.subject}
                  </Link>
                  <div className="text-xs text-muted"><span dir="ltr">{t.number}</span> · {t.category} · {n(t.messages)} پیام</div>
                </TD>
                <TD className="max-w-[200px] truncate">{t.companyName}</TD>
                <TD><PriorityBadge priority={t.priority} /></TD>
                <TD><TicketStatusBadge status={t.status} side="staff" /></TD>
                <TD className="max-w-[160px] truncate">{t.assignee?.name ?? <span className="text-muted">بدون مسئول</span>}</TD>
                <TD className="whitespace-nowrap text-muted">{when(t.lastActivityAt)}</TD>
                <TD className="w-10 text-end text-muted"><ChevronLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden /></TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </div>
      <ul className="divide-y divide-border lg:hidden" aria-label="تیکت‌ها">
        {data.items.map((t) => (
          <li key={t.id}>
            <Link href={adminTicketHref(t.id)} className="block space-y-1.5 px-4 py-3.5 hover:bg-surface-2/60">
              <div className="flex items-start gap-2">
                {t.awaitingSupport ? <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" aria-label="منتظر پاسخ" /> : null}
                <span className="line-clamp-2 font-medium text-text-strong">{t.subject}</span>
              </div>
              <div className="text-[13px] text-muted">{t.companyName} · <span dir="ltr">{t.number}</span> · {when(t.lastActivityAt)}</div>
              <div className="flex flex-wrap items-center gap-2">
                <TicketStatusBadge status={t.status} side="staff" />
                <PriorityBadge priority={t.priority} quiet />
                <span className="ms-auto truncate text-[13px] text-muted">{t.assignee?.name ?? 'بدون مسئول'}</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      <nav aria-label="صفحه‌بندی" className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-3 py-3 text-sm text-muted">
        <span>{formatNumber((data.page - 1) * data.pageSize + 1)} تا {formatNumber(Math.min(data.total, data.page * data.pageSize))} از {formatNumber(data.total)}</span>
        <div className="flex gap-2">
          {data.page > 1 ? <Link href={hrefWith(q, { page: data.page - 1 })} className={cls}>قبلی</Link> : <span aria-disabled className={cn(cls, 'pointer-events-none opacity-50')}>قبلی</span>}
          {data.page < pages ? <Link href={hrefWith(q, { page: data.page + 1 })} className={cls}>بعدی</Link> : <span aria-disabled className={cn(cls, 'pointer-events-none opacity-50')}>بعدی</span>}
        </div>
      </nav>
    </>
  );
}

const EVENT_LABELS: Record<TicketEventKind, string> = {
  created: 'ثبت تیکت',
  status: 'تغییر وضعیت',
  priority: 'تغییر اولویت',
  category: 'تغییر دسته',
  assigned: 'تغییر مسئول',
  closed: 'بستن',
  reopened: 'بازکردن دوباره',
  rated: 'امتیاز شرکت',
};

export async function AdminTicketPage({ id }: { id: string }) {
  await requireModule('admin', 'admin.support');
  if (!UUID.test(id)) notFound();
  let t: AdminTicketView | null | undefined;
  try {
    t = await getAdminTicket(id);
  } catch (e) {
    if (e instanceof ApiError && e.status === 400) notFound();
    t = undefined;
  }
  if (t === null) notFound();
  return (
    <div className="space-y-6">
      <BackLink href={ADMIN_SUPPORT}>پشتیبانی و تیکت‌ها</BackLink>
      {!t ? <Failed what="تیکت" /> : <AdminTicket t={t} />}
    </div>
  );
}

function AdminTicket({ t }: { t: AdminTicketView }) {
  const awaiting = t.status !== 'closed' && t.thread.filter((m) => !m.internal).at(-1)?.side === 'company';
  return (
    <>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <span dir="ltr">{t.number}</span>
          <span>·</span>
          <Link href={hrefWith({ page: 1 } as Clean, { filter: 'all', company: t.company.id })} className="text-link hover:underline">{t.company.name}</Link>
        </div>
        <h1 className="mt-1 text-2xl font-bold md:text-[28px]">{t.subject}</h1>
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-6">
          {awaiting ? <Alert tone="info" title="منتظر پاسخ پشتیبانی">آخرین پیام از شرکت است.</Alert> : null}
          {!t.canManage ? <Alert tone="info" title="فقط مشاهده">برای پاسخ و مدیریت تیکت‌ها مجوز «مدیریت پشتیبانی» لازم است.</Alert> : null}
          <Card className="min-w-0 p-4 md:p-6">
            <TicketThread thread={t.thread} viewer="support" fileHref={(f) => adminTicketFileHref(t.id, f)} />
          </Card>
          {t.canManage && t.status !== 'closed' ? <StaffReply key={`${t.version}-${t.thread.length}`} t={t} /> : null}
          {t.status === 'closed' ? <Alert tone="info" title="این تیکت بسته است">برای پاسخ دوباره، تیکت را باز کنید. شرکت هم تا ۱۴ روز بعد از بستن می‌تواند آن را باز کند.</Alert> : null}
        </div>
        <div className="order-first space-y-6 self-start xl:order-none">
          {t.canManage ? <TicketControls key={t.version} t={t} /> : null}
          <Facts
            rows={[
              ['وضعیت', <TicketStatusBadge key="s" status={t.status} side="staff" />],
              ['اولویت', <PriorityBadge key="p" priority={t.priority} />],
              ['دسته', t.category.name],
              ['کارشناس', t.assignee?.name ?? 'بدون مسئول'],
              ['شرکت', <Link key="c" href={companyHref(t.company.id)} className="text-link hover:underline">{t.company.name}</Link>],
              ['ثبت‌کننده', t.createdByName],
              ['ثبت', when(t.createdAt)],
              ['اولین پاسخ', t.firstResponseAt ? when(t.firstResponseAt) : '—'],
              ['حل‌شده', t.resolvedAt ? when(t.resolvedAt) : '—'],
              ...(t.rating
                ? ([['رضایت', <span key="r" className="inline-flex items-center gap-1"><Star className="size-4 fill-accent text-accent" aria-hidden />{n(t.rating.value)} از ۵</span>]] as [string, React.ReactNode][])
                : []),
            ]}
          />
          {t.rating?.comment ? <Card className="p-5 text-[14px] leading-7"><div className="mb-1 text-muted">نظر شرکت</div>{t.rating.comment}</Card> : null}
          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-text-strong">سابقه</h2>
            <ol className="space-y-3 border-s border-border ps-4 text-[13.5px]">
              {t.history.map((h) => (
                <li key={h.id} className="relative">
                  <span className="absolute -start-[21px] top-1.5 size-2 rounded-full bg-border-strong" aria-hidden />
                  <div className="font-medium text-text-strong">{EVENT_LABELS[h.kind]}{h.to ? <span className="font-normal text-text">: {h.from ? `${h.from} ← ` : ''}{h.to}</span> : null}</div>
                  <div className="text-muted">{h.actor} · {when(h.at)}</div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}
