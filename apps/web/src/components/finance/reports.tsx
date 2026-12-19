import { FINANCE_EXPORT_KIND_LABELS, FINANCE_EXPORT_KINDS, ORDER_STATUSES, type FinanceReport, type OrderStatus } from '@radar/contracts';
import { Alert, BarChart, buttonVariants, Card, cn, StatePanel, StatTile, Table, TBody, TD, TH, THead, TR } from '@radar/ui';
import { BarChart3, Building2, Download, FileSpreadsheet, Lock, ReceiptText, RotateCcw, TrendingUp, Wallet } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { companyHref } from '@/components/admin/companies/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { formatNumber, formatToman } from '@/lib/format';
import { getFinanceReport } from '@/lib/server-api';
import { Failed, FinanceHeader, ymdLabel } from './bits';
import { OrderBadge } from './company-pages';
import { companyOrdersHref, discountHref, financeExportHref, FINANCE_REPORTS } from './paths';
import { ReportFilters } from './report-filters';

/** Admin › Finance › reports and CSV exports (7.1d, P-59; Finance §9). */

const UUID = /^[0-9a-f-]{36}$/i;
const YMD = /^\d{4}-\d{2}-\d{2}$/;
type Search = { from?: string; to?: string; course?: string; company?: string };

/** Chart values in a unit that keeps the axis short: thousand or million Toman. */
function chartScale(maxIrr: number) {
  return maxIrr >= 100_000_000 ? { div: 10_000_000, unit: 'میلیون تومان' } : { div: 10_000, unit: 'هزار تومان' };
}
const round1 = (v: number) => Math.round(v * 10) / 10;

export async function FinanceReportsPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireModule('admin', 'admin.finance');
  const sp = await searchParams;
  const q = {
    from: sp.from && YMD.test(sp.from) ? sp.from : undefined,
    to: sp.to && YMD.test(sp.to) ? sp.to : undefined,
    course: sp.course && UUID.test(sp.course) ? sp.course : undefined,
    company: sp.company && UUID.test(sp.company) ? sp.company : undefined,
  };
  const r = await getFinanceReport(q).catch(() => null);
  return (
    <div className="space-y-6">
      <FinanceHeader title="گزارش‌های مالی" lead="درآمد، تخفیف، مالیات و استرداد در هر بازه‌ی زمانی. درآمد به تاریخ پرداخت و استرداد به تاریخ انجام آن حساب می‌شود؛ مبلغ‌ها به تومان." current="reports" />
      {!r ? <Failed what="گزارش مالی" /> : <Report r={r} />}
    </div>
  );
}

function Report({ r }: { r: FinanceReport }) {
  const t = r.totals;
  const empty = !t.paidOrders && !r.orders.total && !r.payments.succeeded && !r.payments.failed && !r.payments.open && !r.refunds.succeeded;
  const filters = { from: r.range.from, to: r.range.to, course: r.filters.course?.id, company: r.filters.company?.id };
  return (
    <>
      {r.filters.company ? (
        <Alert tone="info" icon={<Building2 aria-hidden />} title={`گزارش مالی ${r.filters.company.name}`} action={<Link href={FINANCE_REPORTS} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>همه‌ی شرکت‌ها</Link>}>
          <Link href={companyOrdersHref(r.filters.company.id)} className="text-link hover:underline">سفارش‌های این شرکت</Link> · <Link href={companyHref(r.filters.company.id)} className="text-link hover:underline">پرونده‌ی شرکت</Link>
        </Alert>
      ) : null}
      <Card className="overflow-hidden p-0">
        <ReportFilters report={r} selects={[{ param: 'course', label: 'دوره', all: 'همه‌ی دوره‌ها', options: r.courses }]} />
        <div className="border-t border-border bg-surface-2/40 px-4 py-2.5 text-[14px] text-muted">
          {ymdLabel(r.range.from)} تا {ymdLabel(r.range.to)} · {formatNumber(r.range.days)} روز{r.filters.course ? <> · دوره‌ی «{r.filters.course.title}»</> : null}
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile label="درآمد ناخالص" value={<Money irr={t.grossIrr} />} hint={`${formatNumber(t.paidOrders)} سفارش پرداخت‌شده`} marker={<Wallet className="size-4" aria-hidden />} />
        <StatTile label="استرداد" value={<Money irr={t.refundsIrr} />} hint={r.refunds.duplicateIrr ? `جدا از ${formatToman(r.refunds.duplicateIrr)} پرداخت تکراری` : 'استردادهای موفق'} marker={<RotateCcw className="size-4" aria-hidden />} />
        <StatTile label="درآمد خالص" value={<Money irr={t.netIrr} />} hint="ناخالص منهای استرداد" marker={<TrendingUp className="size-4" aria-hidden />} />
        <StatTile label="میانگین هر سفارش" value={<Money irr={t.averageIrr} />} hint={`${formatNumber(r.orders.total)} سفارش ثبت شد`} marker={<ReceiptText className="size-4" aria-hidden />} />
      </div>

      {empty ? (
        <Card>
          <StatePanel className="py-14" icon={<BarChart3 aria-hidden />} title="در این بازه سفارش یا پرداختی نیست" description="بازه‌ی زمانی یا دوره را تغییر دهید. سفارش‌ها از «خرید و پرداخت» شرکت‌ها ثبت می‌شوند." />
        </Card>
      ) : (
        <>
          <Card className="p-5">
            <Revenue r={r} />
          </Card>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="font-semibold text-text-strong">ترکیب درآمد</h2>
              <dl className="mt-4 divide-y divide-border text-[14.5px]">
                <Line label="مبلغ پایه‌ی دوره‌ها" irr={t.baseIrr} />
                <Line label="تخفیف" irr={-t.discountIrr} />
                <Line label="مالیات و هزینه‌های اضافی" irr={t.chargesIrr} />
                <Line label="درآمد ناخالص" irr={t.grossIrr} strong />
                <Line label="استرداد" irr={-t.refundsIrr} />
                <Line label="درآمد خالص" irr={t.netIrr} strong />
              </dl>
            </Card>
            <Card className="p-5">
              <h2 className="font-semibold text-text-strong">سفارش‌ها و تراکنش‌ها در این بازه</h2>
              <ul className="mt-4 flex flex-wrap gap-2" aria-label="سفارش‌ها بر اساس وضعیت">
                {ORDER_STATUSES.filter((s) => r.orders.byStatus[s]).map((s) => (
                  <li key={s} className="flex items-center gap-2 rounded-full border border-border px-1.5 py-1 pe-3 text-[13.5px]">
                    <OrderBadge status={s as OrderStatus} />
                    <span className="tabular font-semibold text-text-strong">{formatNumber(r.orders.byStatus[s])}</span>
                  </li>
                ))}
                {!r.orders.total ? <li className="text-[14px] text-muted">سفارشی در این بازه ثبت نشده است.</li> : null}
              </ul>
              <dl className="mt-5 grid grid-cols-2 gap-3 text-[14px]">
                <Count label="پرداخت موفق" value={r.payments.succeeded} hint={formatToman(r.payments.succeededIrr)} tone="success" />
                <Count label="ناموفق یا انصراف" value={r.payments.failed} tone="danger" />
                <Count label="نامعلوم یا در جریان" value={r.payments.open} tone="warning" />
                <Count label="پرداخت تکراری" value={r.payments.duplicate} hint={r.payments.duplicate ? formatToman(r.payments.duplicateIrr) : undefined} tone="warning" />
                <Count label="استرداد موفق" value={r.refunds.succeeded} hint={r.refunds.succeeded ? formatToman(r.refunds.amountIrr) : undefined} tone="neutral" />
                <Count label="استرداد ناموفق" value={r.refunds.failed} tone="danger" />
              </dl>
            </Card>
          </div>

          <Card className="min-w-0 overflow-hidden p-0">
            <h2 className="px-5 pt-5 font-semibold text-text-strong">درآمد بر اساس دوره</h2>
            {r.byCourse.length ? (
              <div className="mt-3 overflow-x-auto">
                <Table aria-label="درآمد بر اساس دوره" className="min-w-0 md:min-w-[640px]">
                  <THead>
                    <tr>
                      <TH>دوره</TH>
                      <TH numeric>سفارش</TH>
                      <TH numeric className="hidden md:table-cell">تخفیف</TH>
                      <TH numeric className="hidden md:table-cell">ناخالص</TH>
                      <TH numeric className="hidden md:table-cell">استرداد</TH>
                      <TH numeric>خالص</TH>
                    </tr>
                  </THead>
                  <TBody>
                    {r.byCourse.map((c) => (
                      <TR key={c.courseId ?? c.title}>
                        <TD className="font-medium text-text-strong md:min-w-48">{c.title}</TD>
                        <TD numeric>{formatNumber(c.orders)}</TD>
                        <TD numeric className="hidden whitespace-nowrap text-muted md:table-cell">{c.discountIrr ? formatToman(c.discountIrr) : '—'}</TD>
                        <TD numeric className="hidden whitespace-nowrap md:table-cell">{formatToman(c.grossIrr)}</TD>
                        <TD numeric className="hidden whitespace-nowrap text-muted md:table-cell">{c.refundsIrr ? formatToman(c.refundsIrr) : '—'}</TD>
                        <TD numeric className="whitespace-nowrap font-semibold text-text-strong">{formatToman(c.netIrr)}</TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </div>
            ) : (
              <p className="px-5 pb-5 pt-2 text-[14px] text-muted">در این بازه دوره‌ای پرداخت نشده است.</p>
            )}
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <SmallTable
              title="مالیات و هزینه‌های اضافی"
              empty="در این بازه مالیات یا هزینه‌ی اضافه‌ای دریافت نشده است."
              head={['عنوان', 'سفارش', 'مبلغ']}
              rows={r.charges.map((c) => ({ key: c.label, cells: [c.label, formatNumber(c.orders), formatToman(c.amountIrr)] }))}
              foot={r.charges.length > 1 ? ['جمع', '', formatToman(t.chargesIrr)] : undefined}
            />
            <SmallTable
              title="کدهای تخفیف"
              empty="در این بازه کد تخفیفی روی سفارش پرداخت‌شده استفاده نشده است."
              head={['کد', 'استفاده', 'مبلغ تخفیف']}
              rows={r.discounts.map((d) => ({
                key: d.codeId ?? d.code,
                cells: [d.codeId ? <Link key="l" href={discountHref(d.codeId)} dir="ltr" className="font-mono text-link hover:underline">{d.code}</Link> : <span key="l" dir="ltr" className="font-mono">{d.code}</span>, formatNumber(d.uses), formatToman(d.discountIrr)],
              }))}
            />
          </div>

          {!r.filters.company ? (
            <SmallTable
              title="شرکت‌ها با بیشترین خرید"
              empty="در این بازه شرکتی خرید نکرده است."
              head={['شرکت', 'سفارش', 'خالص']}
              rows={r.companies.map((c) => ({
                key: c.companyId,
                cells: [<Link key="l" href={`${FINANCE_REPORTS}?company=${c.companyId}`} className="font-medium text-link hover:underline">{c.name}</Link>, formatNumber(c.orders), formatToman(c.netIrr)],
              }))}
            />
          ) : null}
        </>
      )}

      <Exports r={r} filters={filters} />
    </>
  );
}

function Money({ irr }: { irr: number }) {
  const [n, unit] = [formatNumber(Math.round(irr / 10)), 'تومان'];
  return (
    <span className="text-[22px]">
      {n} <span className="text-[14px] font-medium text-muted">{unit}</span>
    </span>
  );
}

function Line({ label, irr, strong }: { label: string; irr: number; strong?: boolean }) {
  return (
    <div className={cn('flex items-center justify-between gap-3 py-2.5', strong && 'font-semibold text-text-strong')}>
      <dt>{label}</dt>
      <dd className="flex items-center gap-1 tabular">
        {irr < 0 ? <><span className="sr-only">منهای</span><span aria-hidden className="text-muted">−</span></> : null}
        {formatToman(Math.abs(irr))}
      </dd>
    </div>
  );
}

function Count({ label, value, hint, tone }: { label: string; value: number; hint?: string; tone: 'success' | 'danger' | 'warning' | 'neutral' }) {
  const dot = { success: 'bg-success', danger: 'bg-danger', warning: 'bg-warning', neutral: 'bg-muted' }[tone];
  return (
    <div className="rounded-[12px] border border-border p-3">
      <dt className="flex items-center gap-1.5 text-muted"><span className={cn('size-2 rounded-full', dot)} aria-hidden />{label}</dt>
      <dd className="mt-1 text-lg font-semibold text-text-strong tabular">{formatNumber(value)}</dd>
      {hint ? <dd className="text-[13px] text-muted tabular">{hint}</dd> : null}
    </div>
  );
}

function Revenue({ r }: { r: FinanceReport }) {
  const max = Math.max(...r.series.map((s) => Math.max(s.grossIrr, s.refundsIrr)));
  const { div, unit } = chartScale(max);
  return (
    <BarChart
      title={`درآمد و استرداد (${unit}، ${r.range.bucket === 'day' ? 'روزانه' : 'ماهانه'})`}
      unit={unit}
      labels={r.series.map((s) => s.label)}
      series={[
        { name: 'درآمد ناخالص', values: r.series.map((s) => round1(s.grossIrr / div)) },
        { name: 'استرداد', values: r.series.map((s) => round1(s.refundsIrr / div)) },
      ]}
    />
  );
}

function SmallTable({ title, head, rows, empty, foot }: { title: string; head: [string, string, string]; rows: { key: string; cells: ReactNode[] }[]; empty: string; foot?: [string, string, string] }) {
  return (
    <Card className="min-w-0 overflow-hidden p-0">
      <h2 className="px-5 pt-5 font-semibold text-text-strong">{title}</h2>
      {rows.length ? (
        <div className="mt-3 overflow-x-auto">
          <Table aria-label={title} className="min-w-0">
            <THead>
              <tr>
                <TH>{head[0]}</TH>
                <TH numeric className="hidden sm:table-cell">{head[1]}</TH>
                <TH numeric>{head[2]}</TH>
              </tr>
            </THead>
            <TBody>
              {rows.map((row) => (
                <TR key={row.key}>
                  <TD className="sm:min-w-40">{row.cells[0]}</TD>
                  <TD numeric className="hidden sm:table-cell">{row.cells[1]}</TD>
                  <TD numeric className="whitespace-nowrap font-medium text-text-strong">{row.cells[2]}</TD>
                </TR>
              ))}
              {foot ? (
                <TR className="bg-surface-2/50 font-semibold text-text-strong">
                  <TD>{foot[0]}</TD>
                  <TD numeric className="hidden sm:table-cell">{foot[1]}</TD>
                  <TD numeric className="whitespace-nowrap">{foot[2]}</TD>
                </TR>
              ) : null}
            </TBody>
          </Table>
        </div>
      ) : (
        <p className="px-5 pb-5 pt-2 text-[14px] text-muted">{empty}</p>
      )}
    </Card>
  );
}

function Exports({ r, filters }: { r: FinanceReport; filters: { from: string; to: string; course?: string; company?: string } }) {
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-semibold text-text-strong"><FileSpreadsheet className="size-5 text-link" aria-hidden />خروجی برای Excel</h2>
          <p className="mt-1 max-w-2xl text-[14px] leading-7 text-muted">فایل CSV با همین بازه و فیلترها؛ در Excel با حروف فارسی درست باز می‌شود. مبلغ‌ها به ریال دقیق و تاریخ‌ها شمسی به وقت تهران است. هر خروجی در تاریخچه‌ی فعالیت ثبت می‌شود.</p>
        </div>
      </div>
      {r.canExport ? (
        <ul className="mt-4 grid gap-3 md:grid-cols-3">
          {FINANCE_EXPORT_KINDS.map((k) => (
            <li key={k} className="flex flex-col justify-between gap-3 rounded-[12px] border border-border p-4">
              <div>
                <div className="font-semibold text-text-strong">{FINANCE_EXPORT_KIND_LABELS[k].title}</div>
                <p className="mt-1 text-[13.5px] leading-6 text-muted">{FINANCE_EXPORT_KIND_LABELS[k].hint}</p>
              </div>
              <a href={financeExportHref(k, filters)} download className={cn(buttonVariants({ variant: 'secondary' }), 'w-full')}>
                <Download aria-hidden />
                دریافت فایل {FINANCE_EXPORT_KIND_LABELS[k].title}
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-4 flex items-start gap-3 rounded-[12px] border border-border bg-surface-2/50 p-4 text-[14px] text-muted">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>خروجی گرفتن از سوابق مالی مجوز جداگانه‌ی «خروجی گرفتن از سوابق مالی» لازم دارد. مدیر کل می‌تواند آن را در «کاربران و دسترسی‌ها» به پروفایل شما بدهد.</span>
        </div>
      )}
    </Card>
  );
}

