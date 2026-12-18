import type { ReactNode } from 'react';
import type { CouncilDashboard } from '@radar/contracts';
import { Avatar, Card, StatTile } from '@radar/ui';
import { ChevronLeft, Gavel } from 'lucide-react';
import Link from 'next/link';
import { formatJalaliDate, formatNumber } from '@/lib/format';
import { ApplicantStatus } from './applicant-status';
import { COUNCIL_ADMISSION, councilApplicantHref } from './bits';

const day = (iso: string) => formatJalaliDate(new Date(iso), { day: 'numeric', month: 'long' });

/** Strategic Council dashboard (Council spec §3.1): applicants waiting for the member first, then recent results. */
export function CouncilDashboardView({ d, upcoming }: { d: CouncilDashboard; upcoming?: ReactNode }) {
  const tiles = [
    { label: 'منتظر ارزیابی شما', value: d.counts.todo, href: COUNCIL_ADMISSION },
    { label: 'منتظر اعضای دیگر', value: d.counts.waiting, href: `${COUNCIL_ADMISSION}?filter=waiting` },
    { label: 'نتیجه حساب شد', value: d.counts.decided, href: `${COUNCIL_ADMISSION}?filter=decided` },
  ];
  const line = d.programs.length
    ? `عضو شورای ${d.programs.slice(0, 2).map((p) => `«${p.title}»`).join(' و ')}${d.programs.length > 2 ? ` و ${formatNumber(d.programs.length - 2)} برنامه‌ی دیگر` : ''}`
    : 'هنوز عضو شورای برنامه‌ای نیستید؛ مدیر برنامه شما را اضافه می‌کند.';
  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">{d.you.fullName ? `سلام، ${d.you.fullName}` : 'داشبورد'}</h1>
        <p className="mt-1 text-muted">{line}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-3">
        {tiles.map((t, i) => (
          <Link key={t.label} href={t.href} className={`rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] ${i === 0 ? 'col-span-2 lg:col-span-1' : ''}`}>
            <StatTile label={t.label} value={formatNumber(t.value)} className="h-full transition-colors hover:bg-surface-2/60" />
          </Link>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card className="h-fit min-w-0">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <div>
              <h2 className="text-lg font-semibold">متقاضیان منتظر ارزیابی شما</h2>
              <p className="mt-0.5 text-sm text-muted">همه‌ی مراحل قبلی را گذرانده‌اند؛ قدیمی‌ترها اول.</p>
            </div>
            {d.counts.todo ? <Link href={COUNCIL_ADMISSION} className="shrink-0 text-sm font-medium text-link hover:underline">همه</Link> : null}
          </div>
          {d.todo.length ? (
            <ul className="divide-y divide-border">
              {d.todo.map((r) => (
                <li key={r.applicationId}>
                  <Link href={councilApplicantHref(r.applicationId)} className="group flex flex-col gap-2 px-5 py-3.5 hover:bg-surface-2/60 sm:flex-row sm:items-center">
                    <span className="flex min-w-0 flex-1 items-center gap-3">
                      <Avatar name={r.company.name} size={40} />
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-text-strong">{r.company.name}</span>
                        <span className="block truncate text-xs text-muted">{[r.programTitle, r.reachedAt ? `رسیده ${day(r.reachedAt)}` : null].filter(Boolean).join(' · ')}</span>
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      <ApplicantStatus r={r} />
                      <ChevronLeft className="hidden size-4 shrink-0 text-muted transition-transform group-hover:-translate-x-0.5 sm:block" aria-hidden />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex items-start gap-3 px-5 py-6">
              <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-primary-soft text-link"><Gavel className="size-5" aria-hidden /></span>
              <p className="text-sm leading-7 text-muted">فعلاً پرونده‌ای منتظر ارزیابی شما نیست. متقاضیانی که همه‌ی مراحل پیش از شورا را بگذرانند این‌جا می‌آیند.</p>
            </div>
          )}
        </Card>
        <div className="min-w-0 space-y-6">
          {upcoming}
          <Card>
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
              <h2 className="text-lg font-semibold">آخرین نتیجه‌ها</h2>
              {d.counts.decided ? <Link href={`${COUNCIL_ADMISSION}?filter=decided`} className="shrink-0 text-sm font-medium text-link hover:underline">همه</Link> : null}
            </div>
            {d.recent.length ? (
              <ul className="divide-y divide-border">
                {d.recent.map((r) => (
                  <li key={r.applicationId}>
                    <Link href={councilApplicantHref(r.applicationId)} className="group flex items-center gap-3 px-5 py-3.5 hover:bg-surface-2/60">
                      <span className="min-w-0 flex-1 truncate font-medium text-text-strong">{r.company.name}</span>
                      <ApplicantStatus r={r} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-muted">هنوز نتیجه‌ای حساب نشده است.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
