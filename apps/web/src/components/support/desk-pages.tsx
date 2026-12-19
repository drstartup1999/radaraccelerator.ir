import { formatDuration, TICKET_PRIORITIES, TICKET_PRIORITY_LABELS, type DurationStat, type SupportReport } from '@radar/contracts';
import { BarChart, Card, StatePanel, StatTile, Table, TBody, TD, TH, THead, TR } from '@radar/ui';
import { BarChart3, CheckCircle2, Clock, Inbox, Star, Timer } from 'lucide-react';
import { ymdLabel } from '@/components/finance/bits';
import { Failed } from '@/components/finance/bits';
import { ReportFilters } from '@/components/finance/report-filters';
import { requireModule } from '@/components/workspace/workspace-route';
import { formatNumber, toPersianDigits } from '@/lib/format';
import { getCannedResponses, getSupportCategories, getSupportHours, getSupportReport } from '@/lib/server-api';
import { SupportHeader } from './admin-pages';
import { CannedResponses, HoursForm, TicketCategories } from './desk-forms';

/** Admin › Support › performance report, canned responses, categories and working hours (7.2b, P-61). */

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const avg1 = (v: number | null) => (v === null ? '—' : toPersianDigits((Math.round(v * 10) / 10).toString()));
const durationHint = (s: DurationStat, what: string) => (s.count ? `میانگین ${formatDuration(s.avgMinutes)} · ${formatNumber(s.count)} ${what}` : `هنوز ${what}ی نیست`);

export async function SupportReportPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  await requireModule('admin', 'admin.support');
  const sp = await searchParams;
  const r = await getSupportReport({ from: sp.from && YMD.test(sp.from) ? sp.from : undefined, to: sp.to && YMD.test(sp.to) ? sp.to : undefined }).catch(() => null);
  return (
    <div className="space-y-6">
      <SupportHeader title="گزارش عملکرد پشتیبانی" lead="حجم تیکت‌ها، زمان اولین پاسخ و زمان حل، رضایت شرکت‌ها و کار هر کارشناس. زمان‌ها ساعت واقعی‌اند (نه فقط ساعات کاری)." current="report" />
      {r ? <Report r={r} /> : <Failed what="گزارش عملکرد" />}
    </div>
  );
}

function Report({ r }: { r: SupportReport }) {
  const t = r.totals;
  const empty = !t.created && !t.closed && !r.rating.count && !r.byAgent.length;
  return (
    <>
      <Card className="overflow-hidden p-0">
        <ReportFilters report={r} />
        <div className="border-t border-border bg-surface-2/40 px-4 py-2.5 text-[14px] text-muted">
          {ymdLabel(r.range.from)} تا {ymdLabel(r.range.to)} · {formatNumber(r.range.days)} روز
        </div>
      </Card>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatTile label="تیکت‌های جاری الان" value={formatNumber(t.openNow)} hint="بسته نشده‌اند (مستقل از بازه)" marker={<Inbox className="size-4" aria-hidden />} />
        <StatTile label="منتظر پاسخ پشتیبانی" value={formatNumber(t.awaitingNow)} hint="آخرین پیام از شرکت است" />
        <StatTile label="بدون مسئول" value={formatNumber(t.unassignedNow)} hint="در صف عمومی" />
      </div>
      {empty ? (
        <Card className="p-0">
          <StatePanel className="py-14" icon={<BarChart3 aria-hidden />} title="در این بازه تیکتی ثبت یا بسته نشده است" description="بازه‌ی زمانی را تغییر دهید." />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile label="تیکت ثبت‌شده" value={formatNumber(t.created)} hint={t.createdOutsideHours ? `${formatNumber(t.createdOutsideHours)} بیرون از ساعات کاری` : 'همه در ساعات کاری یا بدون برنامه'} marker={<Clock className="size-4" aria-hidden />} />
            <StatTile label="میانه‌ی اولین پاسخ" value={<span className="text-[22px]">{formatDuration(r.firstResponse.medianMinutes)}</span>} hint={durationHint(r.firstResponse, 'پاسخ')} marker={<Timer className="size-4" aria-hidden />} />
            <StatTile label="میانه‌ی زمان حل" value={<span className="text-[22px]">{formatDuration(r.resolution.medianMinutes)}</span>} hint={`${durationHint(r.resolution, 'تیکت بسته‌شده')}${t.reopened ? ` · ${formatNumber(t.reopened)} بازگشایی` : ''}`} marker={<CheckCircle2 className="size-4" aria-hidden />} />
            <StatTile label="رضایت شرکت‌ها" value={r.rating.avg === null ? '—' : <span>{avg1(r.rating.avg)} <span className="text-base font-normal text-muted">از ۵</span></span>} hint={r.rating.count ? `${formatNumber(r.rating.count)} امتیاز` : 'هنوز امتیازی ثبت نشده'} marker={<Star className="size-4" aria-hidden />} />
          </div>
          <Card className="min-w-0 p-5">
            <BarChart title={r.range.bucket === 'day' ? 'تیکت‌های ثبت‌شده و بسته‌شده در هر روز' : 'تیکت‌های ثبت‌شده و بسته‌شده در هر ماه'} labels={r.series.map((s) => s.label)} series={[{ name: 'ثبت‌شده', values: r.series.map((s) => s.created) }, { name: 'بسته‌شده', values: r.series.map((s) => s.closed) }]} />
          </Card>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Card className="min-w-0 overflow-hidden p-0">
              <div className="border-b border-border px-5 py-4">
                <h2 className="text-lg font-semibold">رضایت (۱ تا ۵)</h2>
              </div>
              <ul className="space-y-2.5 p-5" aria-label="توزیع امتیازها">
                {[5, 4, 3, 2, 1].map((v) => {
                  const c = r.rating.distribution[v - 1]!;
                  const pct = r.rating.count ? (c / r.rating.count) * 100 : 0;
                  return (
                    <li key={v} className="flex items-center gap-3 text-[14px]">
                      <span className="inline-flex w-10 shrink-0 items-center gap-1 tabular">{toPersianDigits(String(v))}<Star className="size-3.5 fill-accent text-accent" aria-hidden /></span>
                      <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></span>
                      <span className="w-10 shrink-0 text-end tabular text-muted">{formatNumber(c)}</span>
                    </li>
                  );
                })}
              </ul>
            </Card>
            <Card className="min-w-0 overflow-hidden p-0">
              <div className="border-b border-border px-5 py-4">
                <h2 className="text-lg font-semibold">اولویت تیکت‌های ثبت‌شده</h2>
              </div>
              <ul className="divide-y divide-border">
                {TICKET_PRIORITIES.map((p) => (
                  <li key={p} className="flex items-center justify-between px-5 py-3 text-[14.5px]">
                    <span>{TICKET_PRIORITY_LABELS[p]}</span>
                    <span className="tabular font-semibold text-text-strong">{formatNumber(r.byPriority[p])}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
          <Card className="min-w-0 overflow-hidden p-0">
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-lg font-semibold">کارشناسان</h2>
              <p className="text-sm text-muted">پاسخ‌ها و یادداشت‌های داخلی در بازه، تیکت‌های بسته‌شده‌ی سپرده به هر کارشناس، اولین پاسخ‌ها و امتیازها.</p>
            </div>
            {r.byAgent.length ? (
              <Table aria-label="عملکرد کارشناسان" className="min-w-0">
                <THead>
                  <tr>
                    <TH>کارشناس</TH>
                    <TH className="text-end">پاسخ</TH>
                    <TH className="hidden text-end md:table-cell">یادداشت</TH>
                    <TH className="text-end">بسته‌شده</TH>
                    <TH className="hidden text-end md:table-cell">جاری الان</TH>
                    <TH className="hidden text-end lg:table-cell">میانه‌ی اولین پاسخ</TH>
                    <TH className="text-end">رضایت</TH>
                  </tr>
                </THead>
                <TBody>
                  {r.byAgent.map((a) => (
                    <TR key={a.id}>
                      <TD className="max-w-[200px] truncate font-medium text-text-strong">{a.name}</TD>
                      <TD className="text-end tabular">{formatNumber(a.replies)}</TD>
                      <TD className="hidden text-end tabular md:table-cell">{formatNumber(a.notes)}</TD>
                      <TD className="text-end tabular">{formatNumber(a.closed)}</TD>
                      <TD className="hidden text-end tabular md:table-cell">{formatNumber(a.openNow)}</TD>
                      <TD className="hidden whitespace-nowrap text-end lg:table-cell">{formatDuration(a.firstResponse.medianMinutes)}</TD>
                      <TD className="whitespace-nowrap text-end tabular">{a.rating.avg === null ? '—' : `${avg1(a.rating.avg)} (${formatNumber(a.rating.count)})`}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            ) : (
              <p className="px-5 py-6 text-sm text-muted">در این بازه کارشناسی پاسخ نداده است.</p>
            )}
          </Card>
          <Card className="min-w-0 overflow-hidden p-0">
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-lg font-semibold">دسته‌ها</h2>
            </div>
            {r.byCategory.length ? (
              <Table aria-label="تیکت‌ها بر اساس دسته" className="min-w-0">
                <THead>
                  <tr>
                    <TH>دسته</TH>
                    <TH className="text-end">ثبت‌شده</TH>
                    <TH className="text-end">بسته‌شده</TH>
                    <TH className="hidden text-end sm:table-cell">میانه‌ی زمان حل</TH>
                  </tr>
                </THead>
                <TBody>
                  {r.byCategory.map((c) => (
                    <TR key={c.id}>
                      <TD className="font-medium text-text-strong">{c.name}</TD>
                      <TD className="text-end tabular">{formatNumber(c.created)}</TD>
                      <TD className="text-end tabular">{formatNumber(c.closed)}</TD>
                      <TD className="hidden whitespace-nowrap text-end sm:table-cell">{formatDuration(c.resolution.medianMinutes)}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            ) : (
              <p className="px-5 py-6 text-sm text-muted">در این بازه تیکتی نیست.</p>
            )}
          </Card>
        </>
      )}
    </>
  );
}

export async function CannedResponsesPage() {
  await requireModule('admin', 'admin.support');
  const v = await getCannedResponses().catch(() => null);
  return (
    <div className="space-y-6">
      <SupportHeader title="پاسخ‌های آماده" lead="متن‌های آماده برای پرسش‌های تکراری. کارشناس در پاسخ تیکت یکی را درج می‌کند و پیش از ارسال تغییر می‌دهد؛ پاسخ‌های دسته‌ی همان تیکت اول پیشنهاد می‌شوند." current="responses" />
      {v ? <CannedResponses v={v} /> : <Failed what="پاسخ‌های آماده" />}
    </div>
  );
}

export async function TicketCategoriesPage() {
  await requireModule('admin', 'admin.support');
  const v = await getSupportCategories().catch(() => null);
  return (
    <div className="space-y-6">
      <SupportHeader title="دسته‌های تیکت" lead="دسته‌هایی که شرکت‌ها هنگام ثبت تیکت انتخاب می‌کنند." current="categories" />
      {v ? <TicketCategories v={v} /> : <Failed what="دسته‌ها" />}
    </div>
  );
}

export async function SupportHoursPage() {
  await requireModule('admin', 'admin.support');
  const v = await getSupportHours().catch(() => null);
  return (
    <div className="space-y-6">
      <SupportHeader title="ساعات کاری پشتیبانی" lead="شرکت‌ها می‌بینند پشتیبانی الان پاسخ‌گوست یا از چه زمانی پاسخ می‌دهد. ثبت تیکت هیچ‌وقت بسته نمی‌شود." current="hours" />
      {v ? <HoursForm v={v} /> : <Failed what="ساعات کاری" />}
    </div>
  );
}
