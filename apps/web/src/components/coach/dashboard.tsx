import type { ReactNode } from 'react';
import type { CoachDashboard } from '@radar/contracts';
import { Avatar, Card, StatTile } from '@radar/ui';
import { Activity, ArrowLeft, Building2, ChevronLeft, FileInput, Inbox, UserCheck } from 'lucide-react';
import Link from 'next/link';
import { formatJalaliDate, formatNumber } from '@/lib/format';
import { COACH_COMPANIES, CoachStatusBadge, coachCompanyHref } from './bits';
import { ReviewQueue } from '@/components/tasks/review-queue';
import { QuickNotes } from './quick-notes';

const day = (iso: string) => formatJalaliDate(new Date(iso), { day: 'numeric', month: 'long' });

function programLine(programs: CoachDashboard['programs']): string {
  if (!programs.length) return 'هنوز در کادر برنامه‌ای نیستید؛ مدیر برنامه شما را اضافه می‌کند.';
  const shown = programs.slice(0, 2).map((p) => `«${p.title}»`).join(' و ');
  return programs.length > 2 ? `کوچ ${shown} و ${formatNumber(programs.length - 2)} برنامه‌ی دیگر` : `کوچ ${shown}`;
}

/** Coach dashboard (§3.1): what needs attention first, then the coach's own companies, quick notes beside. */
export function CoachDashboardView({ d, upcoming }: { d: CoachDashboard; upcoming?: ReactNode }) {
  const tiles = [
    { label: 'همه‌ی شرکت‌ها', value: d.stats.total, href: COACH_COMPANIES },
    { label: 'در پذیرش', value: d.stats.admission, href: `${COACH_COMPANIES}?status=admission` },
    { label: 'شرکت‌کننده‌ی فعال', value: d.stats.active, href: `${COACH_COMPANIES}?status=active` },
    { label: 'فارغ‌التحصیل', value: d.stats.graduated, href: `${COACH_COMPANIES}?status=graduated` },
  ];
  const actions = [
    { label: 'همه‌ی شرکت‌ها', href: COACH_COMPANIES, icon: Building2 },
    { label: 'شرکت‌های من', href: `${COACH_COMPANIES}?mine=1`, icon: UserCheck },
    { label: 'متقاضیان در ارزیابی', href: `${COACH_COMPANIES}?status=admission`, icon: FileInput },
    { label: 'پایش و پیشرفت', href: '/coach/monitoring', icon: Activity },
  ];
  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">{d.you.fullName ? `سلام، ${d.you.fullName}` : 'داشبورد'}</h1>
        <p className="mt-1 text-muted">{programLine(d.programs)}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]">
            <StatTile label={t.label} value={formatNumber(t.value)} className="h-full transition-colors hover:bg-surface-2/60" />
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Card className="min-w-0">
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-lg font-semibold">درخواست‌های تازه</h2>
              <p className="mt-0.5 text-sm text-muted">آخرین درخواست‌های پذیرش ارسال‌شده در برنامه‌های شما.</p>
            </div>
            {d.newApplications.length ? (
              <ul className="divide-y divide-border">
                {d.newApplications.map((a) => (
                  <li key={`${a.company.id}-${a.submittedAt}`}>
                    <Link href={coachCompanyHref(a.company.id)} className="group flex items-center gap-3 px-5 py-3.5 hover:bg-surface-2/60">
                      <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-primary-soft text-link"><Inbox className="size-5" aria-hidden /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-text-strong">{a.company.name}</span>
                        <span className="block truncate text-xs text-muted">{`${a.programTitle} · ارسال ${day(a.submittedAt)}`}</span>
                      </span>
                      <ChevronLeft className="size-4 shrink-0 text-muted transition-transform group-hover:-translate-x-0.5" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-muted">در برنامه‌های شما هنوز درخواستی ارسال نشده است.</p>
            )}
          </Card>

          <Card className="min-w-0">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
              <div>
                <h2 className="text-lg font-semibold">شرکت‌های من</h2>
                <p className="mt-0.5 text-sm text-muted">شرکت‌هایی که مدیر برنامه شما را به تیمشان تگ کرده است.</p>
              </div>
              {d.mine.length ? <Link href={`${COACH_COMPANIES}?mine=1`} className="shrink-0 text-sm font-medium text-link hover:underline">همه</Link> : null}
            </div>
            {d.mine.length ? (
              <ul className="divide-y divide-border">
                {d.mine.map((c) => (
                  <li key={c.id}>
                    <Link href={coachCompanyHref(c.id)} className="group flex items-center gap-3 px-5 py-3.5 hover:bg-surface-2/60">
                      <Avatar name={c.name} size={40} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-text-strong">{c.name}</span>
                        <span className="block truncate text-xs text-muted">{c.enrollment.programTitle}</span>
                      </span>
                      <CoachStatusBadge status={c.enrollment.status} />
                      <ChevronLeft className="size-4 shrink-0 text-muted transition-transform group-hover:-translate-x-0.5" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-muted">هنوز شرکتی به شما تگ نشده است. همه‌ی شرکت‌های برنامه را از «شرکت‌ها و پروفایل‌ها» می‌بینید.</p>
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          {upcoming}
          <ReviewQueue items={d.awaitingReview} total={d.reviewCount} />
          <Card className="p-5">
            <h2 className="text-lg font-semibold">دسترسی سریع</h2>
            <ul className="mt-3 space-y-2">
              {actions.map((a) => (
                <li key={a.label}>
                  <Link href={a.href} className="group flex min-h-12 items-center gap-3 rounded-control border border-border px-3.5 hover:bg-surface-2">
                    <a.icon className="size-5 text-link" aria-hidden />
                    <span className="flex-1 font-medium text-text-strong">{a.label}</span>
                    <ArrowLeft className="size-4 text-muted transition-transform group-hover:-translate-x-0.5" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
          <QuickNotes initial={d.notes} />
        </div>
      </div>
    </div>
  );
}
