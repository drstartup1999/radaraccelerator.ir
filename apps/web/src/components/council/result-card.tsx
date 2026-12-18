import type { CouncilResultView, EvaluationSummary } from '@radar/contracts';
import { Card, cn, Table, TBody, TD, TH, THead, TR } from '@radar/ui';
import { scoreText } from '@/components/coach/bits';
import { formatJalaliDate, toPersianDigits } from '@/lib/format';
import { fmtScore } from './bits';
import { OutcomeBadge } from './outcome';

const day = (iso: string) => formatJalaliDate(new Date(iso), { day: 'numeric', month: 'long', year: 'numeric' });
const n = (v: number) => toPersianDigits(String(v));

function Section({ title, note, children, id }: { title: string; note?: string; children: React.ReactNode; id?: string }) {
  return (
    <Card className="min-w-0" id={id}>
      <div className="border-b border-border px-5 py-4">
        <h2 className="text-lg font-semibold">{title}</h2>
        {note ? <p className="mt-0.5 text-sm text-muted">{note}</p> : null}
      </div>
      {children}
    </Card>
  );
}

/** The council's automatic result: weighted average, outcome, thresholds and each criterion's average (P-40). */
export function CouncilResultCard({ result, footer }: { result: CouncilResultView; footer?: React.ReactNode }) {
  return (
    <Section title="نتیجه‌ی شورا" note={`میانگین ${n(result.memberCount)} ارزیابی مستقل · ${day(result.computedAt)}`} id="result">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3 px-5 py-5">
        <div>
          <div className="text-[13px] text-muted">میانگین وزنی</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-[34px] font-bold leading-none tabular text-text-strong">{fmtScore(result.score)}</span>
            {result.scale ? <span className="text-muted">از {n(result.scale.max)}</span> : null}
          </div>
        </div>
        <OutcomeBadge outcome={result.outcome} className="mb-1 text-sm" />
        <div className="mb-1 text-[13px] text-muted">
          پذیرفته از {result.acceptScore === null ? '—' : fmtScore(result.acceptScore)} · مشروط از {result.conditionalScore === null ? '—' : fmtScore(result.conditionalScore)}
        </div>
      </div>
      <Table aria-label="میانگین هر معیار" className="border-t border-border">
        <THead>
          <tr>
            <TH>معیار</TH>
            <TH>وزن</TH>
            <TH>میانگین</TH>
          </tr>
        </THead>
        <TBody>
          {result.criteria.map((c) => (
            <TR key={c.id}>
              <TD className="text-text-strong">{c.label}</TD>
              <TD className="tabular text-muted">{n(c.weight)}</TD>
              <TD className="tabular font-semibold text-text-strong">{c.average === null ? '—' : fmtScore(c.average)}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
      {footer ?? (result.outcome === 'conditional' ? <p className="border-t border-border px-5 py-3.5 text-[13.5px] text-muted">شرط‌های پذیرش مشروط را کوچ پیگیری می‌کند؛ بررسی دوباره در شورا لازم نیست.</p> : null)}
    </Section>
  );
}

type Earlier = Pick<EvaluationSummary, 'id' | 'evaluator' | 'score' | 'passed' | 'scale' | 'submittedAt'> & { stage: string; label: string; comment: string };

/** Submitted results of the earlier stages with each evaluator's summary (Council spec §3.2). */
export function EarlierResults({ items, title = 'نتیجه‌ی مراحل قبلی', note = 'ارزیابی‌های ثبت‌شده‌ی کوچ‌ها، منتور و ارزیاب با جمع‌بندی هرکدام.' }: { items: Earlier[]; title?: string; note?: string }) {
  return (
    <Section title={title} note={note}>
      {items.length ? (
        <ul className="divide-y divide-border">
          {items.map((e) => (
            <li key={e.id} className="px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-text-strong">{e.label}</span>
                <span className={cn('font-semibold tabular', e.passed === false ? 'text-warning' : 'text-text-strong')}>
                  {e.stage === 'psychological' ? 'بدون امتیاز · فقط برای شناخت' : scoreText(e.score, e.scale)}
                </span>
              </div>
              <div className="mt-0.5 text-[13px] text-muted">{[e.evaluator?.fullName, e.submittedAt ? day(e.submittedAt) : null, e.passed === false ? 'زیر حد نصاب' : null].filter(Boolean).join(' · ')}</div>
              {e.comment ? <p className="mt-2 whitespace-pre-line break-words rounded-control bg-surface-2 px-3.5 py-2.5 text-[14px] leading-7 text-text">{e.comment}</p> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 py-6 text-sm text-muted">ارزیابی ثبت‌شده‌ای ندارد.</p>
      )}
    </Section>
  );
}
