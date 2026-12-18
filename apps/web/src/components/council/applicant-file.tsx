import { COUNCIL_MEMBER_STATE_LABELS, MEMBER_ROLE_LABELS, type CouncilApplicantDetail } from '@radar/contracts';
import { Alert, Avatar, Badge, Card, cn, Table, TBody, TD, TH, THead, TR } from '@radar/ui';
import { CheckCircle2, ChevronRight, Clock3, Gavel, Info, Lock } from 'lucide-react';
import Link from 'next/link';
import { scoreText } from '@/components/coach/bits';
import { AnswerList } from '@/components/company/application';
import { ProfileFacts } from '@/components/company/profile-facts';
import { formatJalaliDate, toPersianDigits } from '@/lib/format';
import { COUNCIL_ADMISSION, councilFileBase, fmtScore } from './bits';
import { EvaluateButton } from './evaluate-button';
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

/** Applicant profile & evaluation for the council (Council spec §3.2): the whole file, members' progress, own evaluation, automatic result. */
export function ApplicantFile({ d }: { d: CouncilApplicantDetail }) {
  const me = d.members.find((m) => m.you);
  const myState = me?.state ?? 'not_started';
  const submitted = d.members.filter((m) => m.state === 'submitted').length;
  return (
    <div className="space-y-6">
      <Link href={d.result ? `${COUNCIL_ADMISSION}?filter=decided` : COUNCIL_ADMISSION} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-link hover:underline">
        <ChevronRight className="size-4" aria-hidden />
        پذیرش و ارزیابی متقاضیان
      </Link>

      <Card className="p-5 md:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar name={d.company.name} size={56} />
            <div className="min-w-0">
              <h1 className="text-2xl font-bold md:text-[28px]">{d.company.name}</h1>
              <p className="mt-1 text-muted">{[d.programTitle, d.submittedAt ? `درخواست ${day(d.submittedAt)}` : null].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
          {d.result ? (
            <OutcomeBadge outcome={d.result.outcome} className="self-start text-sm sm:self-center" />
          ) : me && d.open && (d.canStart || d.myEvaluationId) ? (
            <EvaluateButton applicationId={d.applicationId} evaluationId={d.myEvaluationId} state={myState} label={d.company.name} />
          ) : null}
        </div>
      </Card>

      {d.result ? null : !me ? (
        <Alert tone="info" icon={<Info aria-hidden />} title="فقط مشاهده">شما عضو شورای این برنامه نیستید؛ پرونده را می‌بینید ولی ارزیابی با اعضای شوراست.</Alert>
      ) : !d.form ? (
        <Alert tone="warning" title="فرم ارزیابی شورا تعیین نشده">مدیر برنامه باید فرم ارزیابی مرحله‌ی شورا را انتخاب کند تا ارزیابی شروع شود.</Alert>
      ) : myState === 'submitted' ? (
        <Alert tone="success" icon={<CheckCircle2 aria-hidden />} title="ارزیابی شما ثبت شد">نتیجه وقتی حساب می‌شود که همه‌ی اعضا ثبت کنند؛ تا آن موقع امتیاز اعضا پنهان است.</Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0 space-y-6">
          {d.result ? (
            <Section title="نتیجه‌ی شورا" note={`میانگین ${n(d.result.memberCount)} ارزیابی مستقل · ${day(d.result.computedAt)}`} id="result">
              <div className="flex flex-wrap items-end gap-x-6 gap-y-3 px-5 py-5">
                <div>
                  <div className="text-[13px] text-muted">میانگین وزنی</div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-[34px] font-bold leading-none tabular text-text-strong">{fmtScore(d.result.score)}</span>
                    {d.result.scale ? <span className="text-muted">از {n(d.result.scale.max)}</span> : null}
                  </div>
                </div>
                <OutcomeBadge outcome={d.result.outcome} className="mb-1 text-sm" />
                <div className="mb-1 text-[13px] text-muted">
                  پذیرفته از {d.result.acceptScore === null ? '—' : fmtScore(d.result.acceptScore)} · مشروط از {d.result.conditionalScore === null ? '—' : fmtScore(d.result.conditionalScore)}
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
                  {d.result.criteria.map((c) => (
                    <TR key={c.id}>
                      <TD className="text-text-strong">{c.label}</TD>
                      <TD className="tabular text-muted">{n(c.weight)}</TD>
                      <TD className="tabular font-semibold text-text-strong">{c.average === null ? '—' : fmtScore(c.average)}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
              {d.result.outcome === 'conditional' ? <p className="border-t border-border px-5 py-3.5 text-[13.5px] text-muted">شرط‌های پذیرش مشروط را کوچ پیگیری می‌کند؛ بررسی دوباره در شورا لازم نیست.</p> : null}
            </Section>
          ) : null}

          <Section title="نتیجه‌ی مراحل قبلی" note="ارزیابی‌های ثبت‌شده‌ی کوچ‌ها، منتور و ارزیاب با جمع‌بندی هرکدام.">
            {d.earlier.length ? (
              <ul className="divide-y divide-border">
                {d.earlier.map((e) => (
                  <li key={e.id} className="px-5 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-text-strong">{e.label}</span>
                      <span className={cn('font-semibold tabular', e.passed === false ? 'text-warning' : 'text-text-strong')}>
                        {e.stage === 'psychological' ? 'بدون امتیاز · فقط برای شناخت' : scoreText(e.score, e.scale)}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[13px] text-muted">{[e.evaluator?.fullName, e.submittedAt ? day(e.submittedAt) : null].filter(Boolean).join(' · ')}</div>
                    {e.comment ? <p className="mt-2 whitespace-pre-line break-words rounded-control bg-surface-2 px-3.5 py-2.5 text-[14px] leading-7 text-text">{e.comment}</p> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-muted">ارزیابی ثبت‌شده‌ای پیش از شورا ندارد.</p>
            )}
          </Section>

          {d.application.form ? (
            <AnswerList form={d.application.form.definition} answers={d.application.answers} files={d.application.files} fileBase={councilFileBase(d.applicationId)} title="درخواست متقاضی" note={`نسخه‌ی ${n(d.application.form.version)} فرم «${d.application.form.name}»`} />
          ) : null}

          {d.profile ? (
            <Section title="پروفایل شرکت" note="همان‌طور که هنگام ارسال درخواست ثبت شد.">
              <ProfileFacts p={d.profile} />
            </Section>
          ) : null}
        </div>

        <div className="min-w-0 space-y-6">
          <Card className="lg:sticky lg:top-24">
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-lg font-semibold">ارزیابی اعضای شورا</h2>
              <p className="mt-0.5 text-sm text-muted">{n(submitted)} از {n(d.members.length)} عضو ثبت کرده‌اند.{d.result ? '' : ' امتیازها تا حساب شدن نتیجه پنهان است.'}</p>
            </div>
            {d.members.length ? (
              <ul className="divide-y divide-border">
                {d.members.map((m) => (
                  <li key={m.member.id} className="flex items-center gap-3 px-5 py-3.5">
                    <Avatar name={m.member.fullName} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-text-strong">{m.member.fullName}{m.you ? ' (شما)' : ''}</div>
                      <div className="text-[13px] text-muted">{m.submittedAt ? `ثبت ${day(m.submittedAt)}` : COUNCIL_MEMBER_STATE_LABELS[m.state]}</div>
                    </div>
                    {m.score !== null ? (
                      <span className="tabular font-semibold text-text-strong">{fmtScore(m.score)}</span>
                    ) : m.state === 'submitted' ? (
                      <Badge tone="success" dot>ثبت کرد</Badge>
                    ) : m.state === 'draft' ? (
                      <Badge tone="primary" dot><Clock3 className="size-3" aria-hidden /> در حال ارزیابی</Badge>
                    ) : (
                      <Badge tone="neutral">شروع نکرده</Badge>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-muted">هنوز عضوی در شورای این برنامه نیست.</p>
            )}
            <dl className="space-y-2 border-t border-border px-5 py-4 text-[14px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">فرم ارزیابی</dt>
                <dd className="text-end text-text-strong">{d.form ? `«${d.form.name}» نسخه‌ی ${n(d.form.version)}` : 'تعیین نشده'}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">پذیرفته از</dt>
                <dd className="tabular text-text-strong">{d.thresholds.accept === null ? 'تعیین نشده' : fmtScore(d.thresholds.accept)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">پذیرش مشروط از</dt>
                <dd className="tabular text-text-strong">{d.thresholds.conditional === null ? 'ندارد' : fmtScore(d.thresholds.conditional)}</dd>
              </div>
            </dl>
            <p className="flex gap-2 border-t border-border px-5 py-3.5 text-[13px] leading-6 text-muted">
              <Gavel className="mt-0.5 size-4 shrink-0" aria-hidden />
              نتیجه فقط از میانگین امتیاز اعضا و آستانه‌های برنامه حساب می‌شود؛ رأی‌گیری جداگانه‌ای در کار نیست.
            </p>
          </Card>

          {d.team.length ? (
            <Section title="اعضای تیم" note="هنگام ارسال درخواست">
              <ul className="divide-y divide-border">
                {d.team.map((t, i) => (
                  <li key={`${t.fullName}-${i}`} className="flex items-center gap-3 px-5 py-3">
                    <Avatar name={t.fullName} size={32} />
                    <div className="min-w-0">
                      <div className="truncate font-medium text-text-strong">{t.fullName}</div>
                      <div className="text-[13px] text-muted">{[t.title, MEMBER_ROLE_LABELS[t.role]].filter(Boolean).join(' · ')}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          {!d.result && !d.open ? (
            <Alert tone="info" icon={<Lock aria-hidden />} title="ارزیابی بسته است">این متقاضی دیگر در مرحله‌ی شورا نیست.</Alert>
          ) : null}
        </div>
      </div>
    </div>
  );
}
