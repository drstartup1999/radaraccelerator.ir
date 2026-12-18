import type { StaffLearningView } from '@radar/contracts';
import { Badge, Card, ProgressBar } from '@radar/ui';
import { BookOpen, Check, CircleDashed } from 'lucide-react';
import { formatJalaliDate } from '@/lib/format';
import { LessonMeter, n, ProgressBadge } from './bits';

/** Coach › Monitoring › one company's learning: course progress and lesson quiz results (P-46). Scores are the company's own quiz results, not evaluations. */
export function StaffLearning({ view }: { view: StaffLearningView }) {
  const s = view.summary;
  const pct = s.lessons ? Math.round((s.done / s.lessons) * 100) : 0;
  if (!view.courses.length) {
    return (
      <Card className="flex flex-col items-center px-6 py-14 text-center">
        <span className="grid size-12 place-items-center rounded-[14px] bg-primary-soft text-link"><BookOpen className="size-6" aria-hidden /></span>
        <div className="mt-4 font-semibold text-text-strong">دوره‌ای برای این برنامه منتشر نشده</div>
        <p className="mt-1 max-w-md text-sm leading-7 text-muted">وقتی مدیر دوره‌ای را برای «{view.programTitle}» منتشر کند، پیشرفت این شرکت این‌جا دیده می‌شود.</p>
      </Card>
    );
  }
  return (
    <div className="space-y-6">
      <Card className="p-5 md:p-6">
        <div className="grid gap-5 md:grid-cols-[1.4fr_1fr_1fr] md:items-center">
          <ProgressBar value={pct} label={`درس‌های گذرانده‌شده: ${n(s.done)} از ${n(s.lessons)}`} />
          <div className="rounded-control bg-surface-2 px-3.5 py-3">
            <div className="text-[13px] text-muted">دوره‌های کامل‌شده</div>
            <div className="mt-0.5 font-semibold text-text-strong tabular">{n(s.completed)} از {n(s.courses)}</div>
          </div>
          <div className="rounded-control bg-surface-2 px-3.5 py-3">
            <div className="text-[13px] text-muted">درس بعدی</div>
            <div className="mt-0.5 truncate font-semibold text-text-strong">{s.next ? s.next.lessonTitle : 'همه گذرانده شده‌اند'}</div>
          </div>
        </div>
      </Card>
      {view.courses.map((c) => (
        <Card key={c.id} className="min-w-0 overflow-hidden p-0">
          <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-text-strong">{c.title}</h2>
              <div className="mt-1"><ProgressBadge status={c.status} /></div>
            </div>
            <LessonMeter done={c.done} total={c.lessons} className="sm:w-64" />
          </div>
          <ul className="divide-y divide-border border-t border-border">
            {c.lessonsList.map((l, i) => (
              <li key={l.id} className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:gap-4">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {l.done ? <Check className="size-5 shrink-0 text-success" aria-label="گذرانده" /> : <CircleDashed className="size-5 shrink-0 text-muted" aria-label="نگذرانده" />}
                  <span className="min-w-0 truncate"><span className="text-muted tabular">{n(i + 1)}. </span>{l.title}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted sm:justify-end">
                  {l.quiz ? (
                    l.quiz.attempts ? (
                      <Badge tone={l.quiz.passed ? 'success' : 'warning'}>{`آزمون: بهترین ${n(l.quiz.best ?? 0)}٪ از ${n(l.quiz.passPercent)}٪، در ${n(l.quiz.attempts)} تلاش`}</Badge>
                    ) : (
                      <Badge tone="neutral">آزمون: هنوز تلاشی نشده</Badge>
                    )
                  ) : null}
                  <span>{l.done ? `گذرانده در ${formatJalaliDate(new Date(l.done.at), { dateStyle: 'medium' })}` : 'هنوز گذرانده نشده'}</span>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
