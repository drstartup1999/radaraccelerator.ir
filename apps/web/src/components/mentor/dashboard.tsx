import type { ReactNode } from 'react';
import type { MentorDashboard } from '@radar/contracts';
import { Avatar, Badge, Card, StatTile } from '@radar/ui';
import { ChevronLeft, ClipboardCheck, FolderKanban } from 'lucide-react';
import Link from 'next/link';
import { formatJalaliDate, formatNumber } from '@/lib/format';
import { AssignmentAction } from './assignment-action';
import { MENTOR_EVALUATIONS, mentorEvaluationHref, programLine, rolesText } from './bits';
import { AssignmentStatus } from './status';

const PROGRAMS_SHOWN = 5;
const day = (iso: string) => formatJalaliDate(new Date(iso), { day: 'numeric', month: 'long' });

/** Mentor & evaluator dashboard (Mentor spec §3.1): evaluations waiting on the user first, then their recent results. */
export function MentorDashboardView({ d, upcoming, mentorship }: { d: MentorDashboard; upcoming?: ReactNode; mentorship?: ReactNode }) {
  const tiles = [
    { label: 'منتظر ارزیابی شما', value: d.counts.todo, href: MENTOR_EVALUATIONS },
    { label: 'پیش‌نویس‌های شما', value: d.counts.drafts, href: MENTOR_EVALUATIONS },
    { label: 'ارزیابی‌های ثبت‌شده', value: d.counts.done, href: `${MENTOR_EVALUATIONS}?filter=done` },
  ];
  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">{d.you.fullName ? `سلام، ${d.you.fullName}` : 'داشبورد'}</h1>
        <p className="mt-1 text-muted">{programLine(d.programs)}</p>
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
              <h2 className="text-lg font-semibold">ارزیابی‌های در انتظار</h2>
              <p className="mt-0.5 text-sm text-muted">متقاضیانی که به مرحله‌ی نقش شما رسیده‌اند؛ قدیمی‌ترها اول.</p>
            </div>
            {d.counts.todo ? <Link href={MENTOR_EVALUATIONS} className="shrink-0 text-sm font-medium text-link hover:underline">همه</Link> : null}
          </div>
          {d.pending.length ? (
            <ul className="divide-y divide-border">
              {d.pending.map((a) => (
                <li key={`${a.applicationId}-${a.stage.kind}`} className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <Avatar name={a.company.name} size={40} />
                    <div className="min-w-0">
                      <div className="truncate font-medium text-text-strong">{a.company.name}</div>
                      <div className="truncate text-xs text-muted">{[a.stage.label, a.programTitle, a.at ? `رسیده ${day(a.at)}` : null].filter(Boolean).join(' · ')}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 sm:shrink-0">
                    <AssignmentStatus a={a} />
                    <AssignmentAction a={a} compact />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex items-start gap-3 px-5 py-6">
              <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-primary-soft text-link"><ClipboardCheck className="size-5" aria-hidden /></span>
              <p className="text-sm leading-7 text-muted">
                {d.programs.length ? 'فعلاً ارزیابی‌ای منتظر شما نیست. وقتی متقاضی‌ای به مرحله‌ای برسد که مدیر به نقش شما سپرده، این‌جا می‌آید.' : 'وقتی مدیر شما را به کادر یک برنامه اضافه کند، ارزیابی‌های آن برنامه این‌جا می‌آید.'}
              </p>
            </div>
          )}
        </Card>

        <div className="min-w-0 space-y-6">
          {mentorship}
          {upcoming}
          <Card>
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
              <h2 className="text-lg font-semibold">آخرین ارزیابی‌های شما</h2>
              {d.counts.done ? <Link href={`${MENTOR_EVALUATIONS}?filter=done`} className="shrink-0 text-sm font-medium text-link hover:underline">همه</Link> : null}
            </div>
            {d.recent.length ? (
              <ul className="divide-y divide-border">
                {d.recent.map((a) => (
                  <li key={a.evaluationId}>
                    <Link href={mentorEvaluationHref(a.evaluationId!)} className="group flex items-center gap-3 px-5 py-3.5 hover:bg-surface-2/60">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-text-strong">{a.company.name}</span>
                        <span className="block truncate text-xs text-muted">{[a.stage.label, a.at ? day(a.at) : null].filter(Boolean).join(' · ')}</span>
                      </span>
                      <AssignmentStatus a={a} />
                      <ChevronLeft className="size-4 shrink-0 text-muted transition-transform group-hover:-translate-x-0.5" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-muted">هنوز ارزیابی‌ای ثبت نکرده‌اید.</p>
            )}
          </Card>

          <Card>
            <h2 className="border-b border-border px-5 py-4 text-lg font-semibold">برنامه‌های من</h2>
            {d.programs.length ? (
              <ul className="divide-y divide-border">
                {d.programs.slice(0, PROGRAMS_SHOWN).map((p) => (
                  <li key={p.id} className="flex items-center gap-3 px-5 py-3.5">
                    <FolderKanban className="size-5 shrink-0 text-link" aria-hidden />
                    <span className="min-w-0 flex-1 truncate font-medium text-text-strong">{p.title}</span>
                    <Badge tone="neutral" className="whitespace-nowrap">{rolesText(p.roles)}</Badge>
                  </li>
                ))}
                {d.programs.length > PROGRAMS_SHOWN ? <li className="px-5 py-3 text-sm text-muted">و {formatNumber(d.programs.length - PROGRAMS_SHOWN)} برنامه‌ی دیگر</li> : null}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-muted">هنوز در کادر برنامه‌ای نیستید.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

