import type { TaskAwaitingReview } from '@radar/contracts';
import { Card } from '@radar/ui';
import { ChevronLeft, Inbox } from 'lucide-react';
import Link from 'next/link';
import { formatJalaliDate, toPersianDigits } from '@/lib/format';
import { coachReportHref, coachTaskHref } from './paths';

const day = (iso: string) => formatJalaliDate(new Date(iso), { day: 'numeric', month: 'long' });

/** Task and report submissions waiting for a coach (Coach spec §3.1 B «Tasks and reports awaiting review»). */
export function ReviewQueue({ items, total, className }: { items: TaskAwaitingReview[]; total?: number; className?: string }) {
  return (
    <Card className={className ? `min-w-0 overflow-hidden p-0 ${className}` : 'min-w-0 overflow-hidden p-0'}>
      <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Inbox className="size-5 text-muted" aria-hidden /> تحویل‌ها و گزارش‌های در انتظار بررسی</h2>
        {total !== undefined && total > items.length ? <span className="text-sm text-muted">{toPersianDigits(String(items.length))} از {toPersianDigits(String(total))}</span> : null}
      </div>
      {items.length ? (
        <ul className="divide-y divide-border">
          {items.map((r) => (
            <li key={`${r.kind}-${r.id}`}>
              <Link href={r.kind === 'report' ? coachReportHref(r.companyId, r.id) : coachTaskHref(r.companyId, r.id)} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-2/60">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-text-strong">{r.title}</div>
                  <div className="text-[13px] text-muted">{r.companyName} · {r.number > 1 ? `ارسال ${toPersianDigits(String(r.number))} · ` : ''}{day(r.submittedAt)}</div>
                </div>
                <ChevronLeft className="size-5 shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 py-6 text-sm text-muted">تحویل یا گزارشی منتظر بررسی شما نیست.</p>
      )}
    </Card>
  );
}
