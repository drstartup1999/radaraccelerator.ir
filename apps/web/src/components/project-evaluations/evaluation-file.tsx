import { COUNCIL_MEMBER_STATE_LABELS, PROJECT_EVALUATION_STATUS_LABELS, ROADMAP_PHASE_STATE_LABELS, type ProjectEvaluationDetail, type ProjectEvaluationResultView } from '@radar/contracts';
import { Alert, Avatar, Badge, Card, cn, ProgressBar, Table, TBody, TD, TH, THead, TR } from '@radar/ui';
import { Ban, CheckCircle2, Flag, Lock, Users } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { scoreText } from '@/components/coach/bits';
import { formatJalaliDate, toPersianDigits } from '@/lib/format';
import { hrefOf, type EvaluationViewer } from './evaluation-list';

const day = (iso: string) => formatJalaliDate(new Date(iso), { day: 'numeric', month: 'long', year: 'numeric' });
const n = (v: number) => toPersianDigits(String(v));
const fmt = (v: number) => v.toLocaleString('fa-IR', { maximumFractionDigits: 2 });

function Section({ title, note, children, id }: { title: string; note?: string; children: ReactNode; id?: string }) {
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

/** The averaged result: overall weighted score and each criterion's average, with a bar so the shape reads at a glance. */
export function ProjectResultCard({ result }: { result: ProjectEvaluationResultView }) {
  const span = result.scale ? result.scale.max - result.scale.min : 0;
  const pct = (v: number) => (result.scale && span > 0 ? Math.round(((v - result.scale.min) / span) * 100) : 0);
  return (
    <Section title="نتیجه‌ی ارزیابی شورا" note={`میانگین ${n(result.memberCount)} ارزیابی مستقل، ${day(result.computedAt)}`} id="result">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3 px-5 py-5">
        <div>
          <div className="text-[13px] text-muted">امتیاز کل (میانگین وزنی)</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-[34px] font-bold leading-none tabular text-text-strong">{fmt(result.score)}</span>
            {result.scale ? <span className="text-muted">از {n(result.scale.max)}</span> : null}
          </div>
        </div>
        {result.closedEarly ? <Badge tone="warning" dot className="mb-1">مدیر پیش از ثبت همه‌ی اعضا بست</Badge> : null}
      </div>
      <Table aria-label="میانگین هر معیار" className="border-t border-border">
        <THead>
          <tr>
            <TH>معیار</TH>
            <TH>وزن</TH>
            <TH className="w-[40%]">میانگین</TH>
          </tr>
        </THead>
        <TBody>
          {result.criteria.map((c) => (
            <TR key={c.id}>
              <TD className="text-text-strong">{c.label}</TD>
              <TD className="tabular text-muted">{n(c.weight)}</TD>
              <TD>
                <div className="flex items-center gap-3">
                  <span className="w-10 shrink-0 font-semibold tabular text-text-strong">{c.average === null ? '—' : fmt(c.average)}</span>
                  {c.average !== null && result.scale ? (
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                      <span className="block h-full rounded-full bg-primary" style={{ width: `${pct(c.average)}%` }} />
                    </span>
                  ) : null}
                </div>
              </TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </Section>
  );
}

/** One evaluation file for the council, the coach and the admin (Council §3.3 details). Internal: never shown to the company. */
export function ProjectEvaluationFile({ d, viewer, actions }: { d: ProjectEvaluationDetail; viewer: EvaluationViewer; actions?: ReactNode }) {
  const submitted = d.memberProgress.filter((m) => m.state === 'submitted').length;
  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold md:text-[28px]">{d.title}</h1>
          <Badge tone={d.status === 'completed' ? 'success' : d.status === 'cancelled' ? 'neutral' : 'primary'} dot>{PROJECT_EVALUATION_STATUS_LABELS[d.status]}</Badge>
        </div>
        <p className="mt-1 text-muted">
          {d.company.name}، {d.programTitle}
          {d.form ? `، فرم «${d.form.name}» نسخه‌ی ${n(d.form.version)}` : ''}
        </p>
      </div>

      {d.status === 'cancelled' ? (
        <Alert tone="warning" icon={<Ban aria-hidden />} title="این درخواست لغو شد">{d.cancelReason ?? '—'}</Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Section title="درخواست کوچ" note={[d.requestedBy?.fullName, day(d.requestedAt)].filter(Boolean).join('، ')}>
            <div className="space-y-4 px-5 py-5">
              {d.milestone ? (
                <div className="inline-flex items-center gap-2 rounded-full bg-surface-2 px-3 py-1.5 text-[13.5px] text-text">
                  <Flag className="size-4 text-muted" aria-hidden />
                  نقطه‌ی عطف: <span className="font-medium text-text-strong">{d.milestone.title}</span>
                  {d.milestone.achievedAt ? <span className="text-muted">انجام‌شده {day(d.milestone.achievedAt)}</span> : null}
                </div>
              ) : null}
              <div>
                <h3 className="text-sm font-semibold text-text-strong">شرح تکمیل</h3>
                <p className="mt-1 whitespace-pre-line break-words leading-7 text-text">{d.summary}</p>
              </div>
              {d.note ? (
                <div>
                  <h3 className="text-sm font-semibold text-text-strong">پیام کوچ به شورا</h3>
                  <p className="mt-1 whitespace-pre-line break-words rounded-control bg-surface-2 px-3.5 py-2.5 leading-7 text-text">{d.note}</p>
                </div>
              ) : null}
            </div>
          </Section>

          {d.result ? <ProjectResultCard result={d.result} /> : null}

          {d.individual.length ? (
            <Section title="ارزیابی هر عضو" note="بعد از حساب شدن نتیجه نمایش داده می‌شود.">
              <ul className="divide-y divide-border">
                {d.individual.map((r) => (
                  <li key={r.member.id} className="px-5 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-medium text-text-strong"><Avatar name={r.member.fullName} size={28} />{r.member.fullName}</span>
                      <span className="font-semibold tabular text-text-strong">{scoreText(r.score, d.result?.scale ?? null)}</span>
                    </div>
                    {r.submittedAt ? <div className="mt-0.5 text-[13px] text-muted">{day(r.submittedAt)}</div> : null}
                    <p className="mt-2 whitespace-pre-line break-words rounded-control bg-surface-2 px-3.5 py-2.5 text-[14px] leading-7 text-text">{r.comment}</p>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          <Section title="نقشه‌ی راه شرکت" note="فازها، تحویل‌ها و نقاط عطف، برای سنجیدن کار در بستر برنامه.">
            {d.roadmap.length ? (
              <ol className="divide-y divide-border">
                {d.roadmap.map((p, i) => (
                  <li key={`${p.title}-${i}`} className="px-5 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-text-strong">{n(i + 1)}. {p.title}</span>
                      <Badge tone={p.state === 'done' ? 'success' : p.state === 'current' ? 'primary' : 'neutral'}>{ROADMAP_PHASE_STATE_LABELS[p.state]}</Badge>
                    </div>
                    {p.deliverables.length ? <p className="mt-1 text-[13.5px] text-muted">تحویل‌ها: {p.deliverables.join('، ')}</p> : null}
                    {p.milestones.length ? (
                      <ul className="mt-2 space-y-1.5">
                        {p.milestones.map((m) => (
                          <li key={m.id} className={cn('flex items-center gap-2 text-[14px]', m.id === d.milestone?.id ? 'font-semibold text-text-strong' : 'text-text')}>
                            {m.achievedAt ? <CheckCircle2 className="size-4 shrink-0 text-success" aria-label="انجام شد" /> : <Flag className="size-4 shrink-0 text-muted" aria-label="در پیش" />}
                            <span className="min-w-0 break-words">{m.title}</span>
                            {m.id === d.milestone?.id ? <Badge tone="accent">موضوع این ارزیابی</Badge> : null}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="px-5 py-5 text-sm text-muted">این شرکت هنوز نقشه‌ی راه ندارد.</p>
            )}
          </Section>

          <Section title="گزارش‌های دوره‌ای شرکت" note="گزارش‌هایی که شرکت فرستاده و کوچ بررسی می‌کند.">
            {d.reports.length ? (
              <ul className="divide-y divide-border">
                {d.reports.map((r, i) => (
                  <li key={`${r.title}-${i}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
                    <div className="min-w-0">
                      <div className="font-medium text-text-strong">{r.title}</div>
                      <div className="text-[13px] text-muted">{[r.period, r.submittedAt ? day(r.submittedAt) : null].filter(Boolean).join('، ')}</div>
                    </div>
                    <Badge tone="neutral">{r.status}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-5 text-sm text-muted">هنوز گزارشی فرستاده نشده است.</p>
            )}
          </Section>
        </div>

        <div className="min-w-0 space-y-6">
          {actions ? <Card className="space-y-3 p-5">{actions}</Card> : null}

          <Section title="اعضای شورا" note={d.status === 'open' ? 'هر عضو جداگانه ارزیابی می‌کند؛ امتیازها تا حساب شدن نتیجه پنهان است.' : undefined}>
            {d.memberProgress.length ? (
              <>
                <div className="px-5 pt-4">
                  <ProgressBar value={d.memberProgress.length ? Math.round((submitted / d.memberProgress.length) * 100) : 0} label={`${n(submitted)} از ${n(d.memberProgress.length)} عضو ثبت کرده‌اند`} />
                </div>
                <ul className="divide-y divide-border">
                  {d.memberProgress.map((m) => (
                    <li key={m.member.id} className="flex items-center justify-between gap-3 px-5 py-3">
                      <span className="flex min-w-0 items-center gap-2 text-text-strong">
                        <Avatar name={m.member.fullName} size={28} />
                        <span className="truncate">{m.member.fullName}{m.you ? ' (شما)' : ''}</span>
                      </span>
                      <span className="shrink-0 text-[13px]">
                        {m.score !== null ? <span className="font-semibold tabular text-text-strong">{fmt(m.score)}</span> : <Badge tone={m.state === 'submitted' ? 'success' : m.state === 'draft' ? 'primary' : 'neutral'} dot>{COUNCIL_MEMBER_STATE_LABELS[m.state]}</Badge>}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <div className="flex items-start gap-2 px-5 py-4 text-sm text-muted"><Users className="mt-0.5 size-4 shrink-0" aria-hidden /> این برنامه هنوز عضو شورا ندارد.</div>
            )}
          </Section>

          <Section title="شرکت">
            <dl className="space-y-3 px-5 py-4 text-[14.5px]">
              <div>
                <dt className="text-[13px] text-muted">نام</dt>
                <dd className="font-medium text-text-strong">{d.company.name}</dd>
              </div>
              <div>
                <dt className="text-[13px] text-muted">حوزه‌ی فعالیت</dt>
                <dd className="text-text">{d.company.sector || '—'}</dd>
              </div>
              {d.company.description ? (
                <div>
                  <dt className="text-[13px] text-muted">محصولات و خدمات</dt>
                  <dd className="whitespace-pre-line break-words leading-7 text-text">{d.company.description}</dd>
                </div>
              ) : null}
            </dl>
          </Section>

          <Section title="ارزیابی‌های قبلی" note="برای مقایسه‌ی عملکرد در طول برنامه.">
            {d.history.length ? (
              <ul className="divide-y divide-border">
                {d.history.map((h) => (
                  <li key={h.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <Link href={hrefOf(viewer, h)} className="font-medium text-text-strong hover:underline">{h.title}</Link>
                      <div className="text-[13px] text-muted">{day(h.requestedAt)}</div>
                    </div>
                    <span className="shrink-0 font-semibold tabular text-text-strong">{scoreText(h.score, h.scale)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-4 text-sm text-muted">این نخستین ارزیابی پروژه‌ی این شرکت است.</p>
            )}
          </Section>
          <p className="flex items-start gap-2 text-[13px] leading-6 text-muted"><Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden /> امتیازها و جمع‌بندی‌های این پرونده داخلی است و شرکت آن‌ها را نمی‌بیند.</p>
        </div>
      </div>
    </div>
  );
}
