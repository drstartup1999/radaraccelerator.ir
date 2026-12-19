import {
  ADMIN_ORDER_FILTER_LABELS,
  ADMIN_ORDER_FILTERS,
  ADMIN_PAYMENT_FILTER_LABELS,
  ADMIN_PAYMENT_FILTERS,
  GATEWAY_PROVIDER_LABELS,
  PAYMENT_STATUS_LABELS,
  REFUND_STATUS_LABELS,
  type AdminOrderFilter,
  type AdminOrdersPage,
  type AdminOrderView,
  type AdminPaymentFilter,
  type AdminPaymentsPage,
  type PaymentStatus,
  type RefundStatus,
} from '@radar/contracts';
import { Alert, Badge, buttonVariants, Card, cn, StatePanel, StatTile, Table, TBody, TD, TH, THead, TR } from '@radar/ui';
import { ArrowLeftRight, Building2, ChevronLeft, CircleAlert, FileText, ReceiptText, RotateCcw, SearchX, Wallet } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { companyHref } from '@/components/admin/companies/bits';
import { BackLink } from '@/components/admin/users/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { formatNumber, formatToman } from '@/lib/format';
import { getFinanceOrder, getFinanceOrders, getFinancePayments } from '@/lib/server-api';
import { AdminRecheck, ListFilters, RefundButton } from './admin-order-forms';
import { FinanceHeader, Failed, day } from './bits';
import { Breakdown } from './company-forms';
import { OrderBadge } from './company-pages';
import { adminOrderHref, companyReportHref, FINANCE_ORDERS, FINANCE_PAYMENTS } from './paths';

/** Server pages of Admin › Finance › orders and transactions (7.1c, P-58). */

const UUID = /^[0-9a-f-]{36}$/i;
const dateTime = (iso: string) => new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' }).format(new Date(iso));

type ListSearch = { q?: string; status?: string; company?: string; page?: string };

function pageOf(sp: ListSearch) {
  return Math.min(1000, Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1));
}

function Pager({ page, pageSize, total, href }: { page: number; pageSize: number; total: number; href: (page: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const cls = cn(buttonVariants({ variant: 'secondary' }), 'min-w-20');
  return (
    <nav aria-label="صفحه‌بندی" className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-3 py-3 text-sm text-muted">
      <span>{formatNumber(from)} تا {formatNumber(to)} از {formatNumber(total)}</span>
      <div className="flex gap-2">
        {page > 1 ? <Link href={href(page - 1)} className={cls}>قبلی</Link> : <span aria-disabled className={cn(cls, 'pointer-events-none opacity-50')}>قبلی</span>}
        {page < pages ? <Link href={href(page + 1)} className={cls}>بعدی</Link> : <span aria-disabled className={cn(cls, 'pointer-events-none opacity-50')}>بعدی</span>}
      </div>
    </nav>
  );
}

function hrefWith(base: string, sp: ListSearch, page: number) {
  const q = new URLSearchParams();
  for (const k of ['q', 'status', 'company'] as const) if (sp[k]) q.set(k, sp[k]!);
  if (page > 1) q.set('page', String(page));
  return q.size ? `${base}?${q}` : base;
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const tone = status === 'succeeded' ? 'success' : status === 'failed' ? 'danger' : status === 'cancelled' ? 'neutral' : 'warning';
  return <Badge dot tone={tone}>{PAYMENT_STATUS_LABELS[status]}</Badge>;
}

function RefundBadge({ status }: { status: RefundStatus }) {
  return <Badge dot tone={status === 'succeeded' ? 'success' : status === 'failed' ? 'danger' : 'warning'}>{REFUND_STATUS_LABELS[status]}</Badge>;
}

// ─── Orders list ─────────────────────────────────────────────────────────────

export async function FinanceOrdersPage({ searchParams }: { searchParams: Promise<ListSearch> }) {
  await requireModule('admin', 'admin.finance');
  const sp = await searchParams;
  const status: AdminOrderFilter = (ADMIN_ORDER_FILTERS as readonly string[]).includes(sp.status ?? '') ? (sp.status as AdminOrderFilter) : 'all';
  const company = sp.company && UUID.test(sp.company) ? sp.company : '';
  const page = pageOf(sp);
  const clean: ListSearch = { q: sp.q?.slice(0, 80), status: status === 'all' ? undefined : status, company: company || undefined };
  const data = await getFinanceOrders({ q: clean.q, status, company, page }).catch(() => null);
  return (
    <div className="space-y-6">
      <FinanceHeader title="سفارش‌ها" lead="همه‌ی سفارش‌های شرکت‌ها، پرداخت‌ها و استردادهای هر سفارش. مبلغ‌ها به تومان." current="orders" />
      {data?.company ? (
        <Alert tone="info" icon={<Building2 aria-hidden />} title={`سابقه‌ی مالی ${data.company.name}`} action={<Link href={FINANCE_ORDERS} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>همه‌ی شرکت‌ها</Link>}>
          <Link href={companyHref(data.company.id)} className="text-link hover:underline">پرونده‌ی شرکت</Link> · <Link href={companyReportHref(data.company.id)} className="text-link hover:underline">گزارش مالی شرکت</Link>
        </Alert>
      ) : null}
      {data ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatTile label="پرداخت‌شده" value={<span className="text-[22px]">{formatToman(data.totals.paidIrr)}</span>} hint="جمع سفارش‌های پرداخت‌شده" marker={<Wallet className="size-4" aria-hidden />} />
          <StatTile label="مسترد شده" value={<span className="text-[22px]">{formatToman(data.totals.refundedIrr)}</span>} hint="جمع استردادهای موفق" marker={<RotateCcw className="size-4" aria-hidden />} />
          <StatTile label="در انتظار پرداخت" value={formatNumber(data.totals.awaiting)} hint="سفارش باز" marker={<ReceiptText className="size-4" aria-hidden />} />
        </div>
      ) : null}
      <Card className="min-w-0 overflow-hidden p-0">
        <ListFilters label="جست‌وجوی سفارش" placeholder="شماره‌ی سفارش یا فاکتور، نام شرکت یا دوره" statuses={ADMIN_ORDER_FILTERS.map((v) => ({ value: v, label: ADMIN_ORDER_FILTER_LABELS[v] }))} />
        <div className="border-t border-border">{data ? <OrdersList data={data} sp={clean} /> : <Failed what="فهرست سفارش‌ها" />}</div>
      </Card>
    </div>
  );
}

function OrdersList({ data, sp }: { data: AdminOrdersPage; sp: ListSearch }) {
  if (!data.items.length) {
    const filtered = !!(sp.q || sp.status);
    return filtered ? (
      <StatePanel className="py-14" icon={<SearchX aria-hidden />} title="سفارشی با این مشخصات پیدا نشد" description="جست‌وجو یا وضعیت را تغییر دهید." action={<Link href={hrefWith(FINANCE_ORDERS, { company: sp.company }, 1)} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>پاک کردن فیلترها</Link>} />
    ) : (
      <StatePanel className="py-14" icon={<ReceiptText aria-hidden />} title="هنوز سفارشی ثبت نشده است" description="وقتی شرکتی از «خرید و پرداخت» دوره‌ای سفارش دهد، این‌جا دیده می‌شود." />
    );
  }
  return (
    <>
      <div className="hidden md:block">
        <Table aria-label="سفارش‌ها">
          <THead>
            <tr>
              <TH>سفارش</TH>
              <TH>شرکت</TH>
              <TH className="text-end">مبلغ</TH>
              <TH>وضعیت</TH>
              <TH>تاریخ</TH>
              <TH><span className="sr-only">باز کردن</span></TH>
            </tr>
          </THead>
          <TBody>
            {data.items.map((o) => (
              <TR key={o.id} className="group relative hover:bg-surface-2/60">
                <TD>
                  <Link href={adminOrderHref(o.id)} className="font-medium text-text-strong after:absolute after:inset-0 hover:underline">{o.title}</Link>
                  <div className="text-xs text-muted"><span dir="ltr">{o.number}</span>{o.invoiceNumber ? <> · <span dir="ltr">{o.invoiceNumber}</span></> : null}</div>
                </TD>
                <TD className="max-w-[240px] truncate">{o.companyName}</TD>
                <TD className="whitespace-nowrap text-end tabular">
                  {formatToman(o.totalIrr)}
                  {o.refundedIrr ? <div className="text-xs text-muted">مسترد: {formatToman(o.refundedIrr)}</div> : null}
                </TD>
                <TD><OrderBadge status={o.status} /></TD>
                <TD className="whitespace-nowrap text-muted">{day(o.createdAt)}</TD>
                <TD className="w-10 text-end text-muted"><ChevronLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden /></TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </div>
      <ul className="divide-y divide-border md:hidden" aria-label="سفارش‌ها">
        {data.items.map((o) => (
          <li key={o.id}>
            <Link href={adminOrderHref(o.id)} className="block space-y-1.5 px-3 py-3.5 hover:bg-surface-2/60">
              <div className="font-medium text-text-strong">{o.title}</div>
              <div className="text-[13px] text-muted">{o.companyName} · <span dir="ltr">{o.number}</span> · {day(o.createdAt)}</div>
              <div className="flex items-center justify-between gap-3">
                <span className="tabular font-semibold text-text-strong">{formatToman(o.totalIrr)}</span>
                <OrderBadge status={o.status} />
              </div>
            </Link>
          </li>
        ))}
      </ul>
      <Pager page={data.page} pageSize={data.pageSize} total={data.total} href={(p) => hrefWith(FINANCE_ORDERS, sp, p)} />
    </>
  );
}

// ─── Order detail ────────────────────────────────────────────────────────────

export async function FinanceOrderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireModule('admin', 'admin.finance');
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const o = await getFinanceOrder(id).catch(() => undefined);
  if (o === null) notFound();
  if (o === undefined) return <Failed what="سفارش" />;
  return <OrderDetail o={o} />;
}

function OrderDetail({ o }: { o: AdminOrderView }) {
  const duplicates = o.payments.filter((p) => p.duplicate && p.refundableIrr > 0);
  return (
    <div className="space-y-6">
      <BackLink href={FINANCE_ORDERS}>سفارش‌ها</BackLink>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-muted">سفارش <span dir="ltr">{o.number}</span>{o.invoiceNumber ? <> · فاکتور <span dir="ltr">{o.invoiceNumber}</span></> : null}</p>
          <h1 className="mt-1 text-2xl font-bold md:text-[28px]">{o.title}</h1>
        </div>
        <OrderBadge status={o.status} />
      </div>
      {duplicates.length ? (
        <Alert tone="warning" icon={<CircleAlert aria-hidden />} title="پرداخت تکراری">
          برای این سفارش {formatNumber(duplicates.length)} پرداخت اضافه رسیده است ({formatToman(duplicates.reduce((s, p) => s + p.refundableIrr, 0))}). آن را از فهرست پرداخت‌ها مسترد کنید.
        </Alert>
      ) : null}
      {o.accessRevoked ? <Alert tone="info" title="دسترسی به دوره برداشته شد">با استرداد کامل، دوره از «دوره‌های خریداری‌شده»ی شرکت برداشته شد. شرکت می‌تواند دوباره بخرد.</Alert> : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <Card className="p-0">
            <h2 className="px-6 pt-5 font-semibold text-text-strong">پرداخت‌ها</h2>
            {o.payments.length ? (
              <ul className="mt-3 divide-y divide-border">
                {o.payments.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 px-6 py-4">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <PaymentStatusBadge status={p.status} />
                        {p.duplicate ? <Badge tone="warning">تکراری</Badge> : null}
                        <span className="tabular text-[15px] text-text">{formatToman(p.amountIrr)}</span>
                      </div>
                      <div className="text-[13px] text-muted">
                        {GATEWAY_PROVIDER_LABELS[p.provider]} · {dateTime(p.createdAt)}
                        {p.referenceId ? <> · کد پیگیری <span dir="ltr" className="font-medium text-text">{p.referenceId}</span></> : null}
                      </div>
                      {p.refundedIrr ? <div className="text-[13px] text-muted">مسترد شده: <span className="tabular text-text">{formatToman(p.refundedIrr)}</span></div> : null}
                      {p.message ? <p className="text-[13px] text-muted">{p.message}</p> : null}
                    </div>
                    <div className="flex gap-2">
                      {p.canVerify ? <AdminRecheck orderId={o.id} paymentId={p.id} /> : null}
                      {o.canRefund && p.refundableIrr > 0 ? <RefundButton order={o} payment={p} /> : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-6 pt-2 pb-5 text-sm text-muted">هنوز پرداختی برای این سفارش شروع نشده است.</p>
            )}
          </Card>

          <Card className="p-0">
            <h2 className="px-6 pt-5 font-semibold text-text-strong">استردادها</h2>
            {o.refunds.length ? (
              <ul className="mt-3 divide-y divide-border">
                {o.refunds.map((r) => (
                  <li key={r.id} className="space-y-1 px-6 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <RefundBadge status={r.status} />
                      <span className="tabular text-[15px] text-text">{formatToman(r.amountIrr)}</span>
                      <span dir="ltr" className="text-[13px] text-muted">{r.number}</span>
                    </div>
                    <div className="text-[13px] text-muted">
                      {dateTime(r.createdAt)} · {r.createdByName}
                      {r.referenceId ? <> · کد پیگیری <span dir="ltr" className="font-medium text-text">{r.referenceId}</span></> : null}
                    </div>
                    <p className="text-[14px] leading-6 text-text">{r.reason}</p>
                    {r.message ? <p className="text-[13px] text-danger">{r.message}</p> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-6 pt-2 pb-5 text-sm text-muted">استردادی ثبت نشده است.</p>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="space-y-4 p-6">
            <h2 className="font-semibold text-text-strong">مبلغ سفارش</h2>
            <Breakdown b={o.breakdown} code={o.discountCode} />
            {o.refundedIrr ? <div className="flex justify-between gap-3 border-t border-border pt-3 text-[15px]"><span className="text-muted">مسترد شده</span><span className="tabular text-text">{formatToman(o.refundedIrr)}</span></div> : null}
          </Card>
          <Card className="space-y-3 p-6">
            <h2 className="font-semibold text-text-strong">خریدار</h2>
            <Link href={companyHref(o.companyId)} className="font-medium text-link hover:underline">{o.buyer.companyName}</Link>
            <dl className="space-y-1.5 text-[14px]">
              <Meta label="ثبت سفارش" value={`${dateTime(o.createdAt)} · ${o.createdByName}`} />
              {o.paidAt ? <Meta label="پرداخت" value={dateTime(o.paidAt)} /> : null}
              {o.buyer.nationalId ? <Meta label="شناسه‌ی ملی" value={<span dir="ltr">{o.buyer.nationalId}</span>} /> : null}
              {o.buyer.city ? <Meta label="شهر" value={o.buyer.city} /> : null}
            </dl>
            <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-[14px]">
              <Link href={`${FINANCE_ORDERS}?company=${o.companyId}`} className="inline-flex min-h-11 items-center gap-1.5 text-link hover:underline"><FileText className="size-4" aria-hidden /> سابقه‌ی مالی شرکت</Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="text-end text-text">{value}</dd>
    </div>
  );
}

// ─── Transactions ────────────────────────────────────────────────────────────

export async function FinancePaymentsPage({ searchParams }: { searchParams: Promise<ListSearch> }) {
  await requireModule('admin', 'admin.finance');
  const sp = await searchParams;
  const status: AdminPaymentFilter = (ADMIN_PAYMENT_FILTERS as readonly string[]).includes(sp.status ?? '') ? (sp.status as AdminPaymentFilter) : 'all';
  const page = pageOf(sp);
  const clean: ListSearch = { q: sp.q?.slice(0, 80), status: status === 'all' ? undefined : status };
  const data = await getFinancePayments({ q: clean.q, status, page }).catch(() => null);
  return (
    <div className="space-y-6">
      <FinanceHeader title="تراکنش‌ها" lead="هر تلاش پرداخت آنلاین با نتیجه‌ای که سرور از درگاه گرفته است. اطلاعات کارت هیچ‌جا ذخیره نمی‌شود." current="payments" />
      {data && (data.counts.open || data.counts.duplicate) ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {data.counts.open ? <Alert className="min-w-0" tone="warning" title={`${formatNumber(data.counts.open)} پرداخت با نتیجه‌ی نامعلوم`}>در سفارش هر کدام «استعلام از درگاه» را بزنید.</Alert> : null}
          {data.counts.duplicate ? <Alert className="min-w-0" tone="warning" title={`${formatNumber(data.counts.duplicate)} پرداخت تکراری`}>پولی که برای سفارشِ پرداخت‌شده دوباره رسیده؛ باید مسترد شود.</Alert> : null}
        </div>
      ) : null}
      <Card className="min-w-0 overflow-hidden p-0">
        <ListFilters label="جست‌وجوی تراکنش" placeholder="کد پیگیری، شماره‌ی سفارش یا نام شرکت" statuses={ADMIN_PAYMENT_FILTERS.map((v) => ({ value: v, label: ADMIN_PAYMENT_FILTER_LABELS[v] }))} />
        <div className="border-t border-border">{data ? <PaymentsList data={data} sp={clean} /> : <Failed what="فهرست تراکنش‌ها" />}</div>
      </Card>
    </div>
  );
}

function PaymentsList({ data, sp }: { data: AdminPaymentsPage; sp: ListSearch }) {
  if (!data.items.length) {
    return sp.q || sp.status ? (
      <StatePanel className="py-14" icon={<SearchX aria-hidden />} title="تراکنشی با این مشخصات پیدا نشد" description="جست‌وجو یا وضعیت را تغییر دهید." action={<Link href={FINANCE_PAYMENTS} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>پاک کردن فیلترها</Link>} />
    ) : (
      <StatePanel className="py-14" icon={<ArrowLeftRight aria-hidden />} title="هنوز پرداختی انجام نشده است" description="هر بار که شرکتی به درگاه برود، یک تراکنش این‌جا ثبت می‌شود." />
    );
  }
  return (
    <>
      <div className="hidden md:block">
        <Table aria-label="تراکنش‌ها">
          <THead>
            <tr>
              <TH>سفارش</TH>
              <TH>شرکت</TH>
              <TH className="text-end">مبلغ</TH>
              <TH>نتیجه</TH>
              <TH>کد پیگیری</TH>
              <TH>زمان</TH>
            </tr>
          </THead>
          <TBody>
            {data.items.map((p) => (
              <TR key={p.id} className="group relative hover:bg-surface-2/60">
                <TD>
                  <Link href={adminOrderHref(p.orderId)} className="font-medium text-text-strong after:absolute after:inset-0 hover:underline"><span dir="ltr">{p.orderNumber}</span></Link>
                  <div className="max-w-[220px] truncate text-xs text-muted">{p.title}</div>
                </TD>
                <TD className="max-w-[200px] truncate">{p.companyName}</TD>
                <TD className="whitespace-nowrap text-end tabular">
                  {formatToman(p.amountIrr)}
                  {p.refundedIrr ? <div className="text-xs text-muted">مسترد: {formatToman(p.refundedIrr)}</div> : null}
                </TD>
                <TD><div className="flex flex-wrap gap-1.5"><PaymentStatusBadge status={p.status} />{p.duplicate ? <Badge tone="warning">تکراری</Badge> : null}</div></TD>
                <TD dir="ltr" className="text-end text-muted">{p.referenceId ?? '—'}</TD>
                <TD className="whitespace-nowrap text-muted">{dateTime(p.createdAt)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </div>
      <ul className="divide-y divide-border md:hidden" aria-label="تراکنش‌ها">
        {data.items.map((p) => (
          <li key={p.id}>
            <Link href={adminOrderHref(p.orderId)} className="block space-y-1.5 px-3 py-3.5 hover:bg-surface-2/60">
              <div className="flex items-center justify-between gap-3">
                <span className="tabular font-semibold text-text-strong">{formatToman(p.amountIrr)}</span>
                <div className="flex gap-1.5"><PaymentStatusBadge status={p.status} />{p.duplicate ? <Badge tone="warning">تکراری</Badge> : null}</div>
              </div>
              <div className="text-[13px] text-muted">{p.companyName} · <span dir="ltr">{p.orderNumber}</span></div>
              <div className="text-[13px] text-muted">{dateTime(p.createdAt)}{p.referenceId ? <> · <span dir="ltr">{p.referenceId}</span></> : null}</div>
            </Link>
          </li>
        ))}
      </ul>
      <Pager page={data.page} pageSize={data.pageSize} total={data.total} href={(n) => hrefWith(FINANCE_PAYMENTS, sp, n)} />
    </>
  );
}
