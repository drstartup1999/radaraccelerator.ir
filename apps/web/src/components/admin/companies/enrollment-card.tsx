import type { AdminEnrollmentDetail } from '@radar/contracts';
import { Card } from '@radar/ui';
import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { formatJalaliDate, formatJalaliDateTime } from '@/lib/format';
import { EnrollmentBadge } from './bits';
import { CoachTags } from './coach-tags';
import { GraduationPanel } from './graduation';

const day = (iso: string) => formatJalaliDate(new Date(iso), { dateStyle: 'medium' });

/** One program the company takes part in: its state, its coaches, and both histories. */
export function EnrollmentCard({ enrollment: e, canManage }: { enrollment: AdminEnrollmentDetail; canManage: boolean }) {
  return (
    <Card className="p-0" aria-labelledby={`enr-${e.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 md:px-6">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <h2 id={`enr-${e.id}`} className="text-lg font-semibold">{e.programTitle}</h2>
          <EnrollmentBadge level={e.level} subStatus={e.subStatus} />
        </div>
        <Link href={`/admin/programs/${e.programId}`} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-link hover:underline">
          صفحه‌ی برنامه <ExternalLink className="size-3.5" aria-hidden />
        </Link>
      </div>
      <div className="px-5 py-5 md:px-6">
        <CoachTags enrollment={e} canManage={canManage} />
      </div>
      {e.graduation || (e.canGraduate && canManage) ? (
        <div className="border-t border-border px-5 py-5 md:px-6">
          <GraduationPanel enrollment={e} canManage={canManage} />
        </div>
      ) : null}
      <div className="grid gap-6 border-t border-border px-5 py-5 md:grid-cols-2 md:px-6">
        <section aria-label="مسیر در برنامه">
          <h3 className="text-[15px] font-semibold">مسیر در برنامه</h3>
          {e.history.length ? (
            <ol className="mt-3 space-y-0">
              {e.history.map((h, i) => (
                <li key={`${h.at}-${i}`} className="relative flex gap-3 pb-4 last:pb-0">
                  {i < e.history.length - 1 ? <span className="absolute start-[5px] top-4 h-full w-px bg-border" aria-hidden /> : null}
                  <span className={`relative mt-1.5 size-[11px] shrink-0 rounded-full border-2 ${i === 0 ? 'border-primary bg-primary' : 'border-border bg-surface'}`} aria-hidden />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-text-strong">{h.label}</div>
                    <div className="text-xs text-muted">{formatJalaliDateTime(new Date(h.at))}</div>
                    {h.reason ? <p className="mt-1 text-sm text-text">{h.reason}</p> : null}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 text-sm text-muted">هنوز تغییری ثبت نشده است.</p>
          )}
        </section>
        <section aria-label="سابقه‌ی کوچ‌ها">
          <h3 className="text-[15px] font-semibold">سابقه‌ی کوچ‌ها</h3>
          {e.coachHistory.length ? (
            <ul className="mt-3 space-y-3">
              {e.coachHistory.map((h, i) => (
                <li key={`${h.coach.id}-${h.from}-${i}`} className="text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-text-strong">{h.coach.fullName}</span>
                    {h.until ? null : <span className="rounded-full bg-success-soft px-2 py-0.5 text-xs text-success">فعلی</span>}
                  </div>
                  <div className="text-xs text-muted">
                    {h.until ? `${day(h.from)} تا ${day(h.until)}` : `از ${day(h.from)}`}
                    {h.by ? ` · تگ: ${h.by.fullName}` : ''}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted">هنوز کوچی تگ نشده است.</p>
          )}
        </section>
      </div>
    </Card>
  );
}
