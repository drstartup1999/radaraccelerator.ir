'use client';

import type { MonitoringPage } from '@radar/contracts';
import { Badge, Card, cn, Input, Select } from '@radar/ui';
import { ChevronLeft, MapPinned, Search, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { toPersianDigits } from '@/lib/format';
import { coachMonitoringHref } from './bits';

const n = (v: number) => toPersianDigits(String(v));

/** Coach › Monitoring & Progress: accepted companies of the coach's programs and how far their roadmap is (Coach spec §3.4 A). */
export function MonitoringList({ data }: { data: MonitoringPage }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [pending, start] = useTransition();
  const first = useRef(true);
  const push = (k: string, v: string) => {
    const sp = new URLSearchParams(params);
    if (v) sp.set(k, v);
    else sp.delete(k);
    start(() => router.replace(sp.size ? `${pathname}?${sp}` : pathname, { scroll: false }));
  };
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => push('q', q.trim()), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  const filtered = !!(params.get('q') || params.get('program'));
  return (
    <Card className="min-w-0 overflow-hidden p-0">
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="جست‌وجوی نام شرکت" aria-label="جست‌وجوی نام شرکت" className="pr-10" />
        </div>
        {data.programs.length > 1 ? (
          <Select aria-label="برنامه" value={params.get('program') ?? ''} onChange={(e) => push('program', e.target.value)} className="sm:w-64">
            <option value="">همه‌ی برنامه‌ها</option>
            {data.programs.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </Select>
        ) : null}
      </div>
      <div className={cn('border-t border-border transition-opacity', pending && 'opacity-60')} aria-busy={pending}>
        {data.rows.length ? (
          <ul className="divide-y divide-border">
            {data.rows.map((r) => {
              const p = r.progress;
              const pct = p && p.milestones.total ? Math.round((p.milestones.done / p.milestones.total) * 100) : 0;
              return (
                <li key={`${r.companyId}-${r.programId}`}>
                  <Link href={coachMonitoringHref(r.companyId)} className="flex flex-col gap-3 px-5 py-4 hover:bg-surface-2/60 md:flex-row md:items-center md:gap-6">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-text-strong">{r.companyName}</span>
                        {r.graduated ? <Badge tone="neutral">فارغ‌التحصیل</Badge> : null}
                        {r.awaitingReview ? <Badge tone="primary" dot>{n(r.awaitingReview)} تحویل در انتظار بررسی</Badge> : null}
                        {r.overdueTasks ? <Badge tone="danger">{n(r.overdueTasks)} وظیفه‌ی عقب‌افتاده</Badge> : null}
                        {r.overdueReports ? <Badge tone="danger">{n(r.overdueReports)} گزارش عقب‌افتاده</Badge> : null}
                        {r.openIssues ? <Badge tone="warning" dot>{n(r.openIssues)} مشکل باز</Badge> : null}
                      </div>
                      <div className="mt-0.5 text-sm text-muted">{r.programTitle}{r.currentPhase ? ` · فاز فعلی: ${r.currentPhase}` : ''}{r.learning.lessons ? ` · آموزش: ${n(r.learning.done)} از ${n(r.learning.lessons)} درس` : ''}</div>
                    </div>
                    {p ? (
                      <div className="flex items-center gap-5 md:w-[420px]">
                        <div className="min-w-0 flex-1">
                          <div className="flex justify-between text-[13px] text-muted"><span>نقاط عطف</span><span className="tabular">{n(p.milestones.done)} از {n(p.milestones.total)}</span></div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`پیشرفت ${r.companyName}`}>
                            <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                        <div className="w-28 shrink-0 text-[13px]">
                          {p.milestones.overdue ? <span className="inline-flex items-center gap-1 text-danger"><TriangleAlert className="size-4" aria-hidden /> {n(p.milestones.overdue)} عقب‌افتاده</span> : <span className="text-muted">بدون تأخیر</span>}
                        </div>
                      </div>
                    ) : (
                      <span className="text-sm text-muted md:w-[420px]">نقشه‌ی راه ساخته نشده</span>
                    )}
                    <ChevronLeft className="hidden size-5 shrink-0 text-muted md:block" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="grid size-12 place-items-center rounded-[14px] bg-primary-soft text-link"><MapPinned className="size-6" aria-hidden /></span>
            <div className="mt-4 font-semibold text-text-strong">{filtered ? 'شرکتی با این مشخصات نیست' : 'هنوز شرکت پذیرفته‌شده‌ای ندارید'}</div>
            <p className="mt-1 max-w-md text-sm leading-7 text-muted">{filtered ? 'جست‌وجو یا برنامه را تغییر دهید.' : 'شرکت‌ها بعد از پذیرش در برنامه‌های شما، با نقشه‌ی راهشان این‌جا می‌آیند.'}</p>
          </div>
        )}
      </div>
    </Card>
  );
}
