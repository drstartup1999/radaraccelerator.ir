import type { PerformanceIndicators } from '@radar/contracts';
import { Card, cn } from '@radar/ui';
import { toPersianDigits } from '@/lib/format';

const n = (v: number) => toPersianDigits(String(v));
const pct = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0);

function Tile({ label, value, hint, tone, bar }: { label: string; value: string; hint?: string; tone?: 'warning' | 'danger'; bar?: number }) {
  return (
    <Card className="min-w-0 p-4">
      <div className="text-[13px] text-muted">{label}</div>
      <div className={cn('mt-2 text-[26px] font-bold leading-none tabular', tone === 'danger' ? 'text-danger' : tone === 'warning' ? 'text-warning' : 'text-text-strong')}>{value}</div>
      {bar !== undefined ? (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label={label} aria-valuenow={bar} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(0, Math.min(100, bar))}%` }} />
        </div>
      ) : null}
      {hint ? <div className="mt-2 text-[12.5px] text-muted">{hint}</div> : null}
    </Card>
  );
}

/** Coach §3.4 E: indicators from the program's own data only (no invented metrics, P-55). */
export function Indicators({ i }: { i: PerformanceIndicators }) {
  const o = i.roadmap?.objectives;
  const m = i.roadmap?.milestones;
  const t = i.tasks;
  return (
    <section aria-labelledby="ind-h" className="space-y-3">
      <h2 id="ind-h" className="text-lg font-semibold">شاخص‌های عملکرد</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <Tile label="پیشرفت اهداف" value={o && o.total ? `${n(pct(o.done, o.total))}٪` : '—'} hint={o && o.total ? `${n(o.done)} از ${n(o.total)} هدف` : 'نقشه‌ی راه هدفی ندارد'} bar={o && o.total ? pct(o.done, o.total) : undefined} />
        <Tile label="نقاط عطف انجام‌شده" value={m && m.total ? `${n(m.done)} از ${n(m.total)}` : '—'} hint={m?.overdue ? `${n(m.overdue)} عقب‌افتاده` : undefined} bar={m && m.total ? pct(m.done, m.total) : undefined} />
        <Tile label="تکمیل وظایف" value={i.taskCompletion === null ? '—' : `${n(i.taskCompletion)}٪`} hint={t ? `${n(t.done)} انجام‌شده، ${n(t.open + t.submitted + t.revision)} در جریان` : 'وظیفه‌ای محول نشده'} bar={i.taskCompletion ?? undefined} />
        <Tile label="فعالیت‌های عقب‌افتاده" value={n(i.delayed)} tone={i.delayed ? 'warning' : undefined} hint="نقطه‌ی عطف، وظیفه، گزارش و اقدام اصلاحی" />
        <Tile label="مشکلات باز" value={n(i.openIssues)} tone={i.highIssues ? 'danger' : i.openIssues ? 'warning' : undefined} hint={i.highIssues ? `${n(i.highIssues)} با شدت زیاد` : undefined} />
        <Tile label="آموزش" value={i.learning.lessons ? `${n(i.learning.done)} از ${n(i.learning.lessons)}` : '—'} hint="درس‌های گذرانده" bar={i.learning.lessons ? pct(i.learning.done, i.learning.lessons) : undefined} />
      </div>
    </section>
  );
}
