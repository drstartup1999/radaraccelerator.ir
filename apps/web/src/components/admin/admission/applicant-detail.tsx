import { COMPANY_OUTCOME_TITLES, CONDITION_STATUS_LABELS, HELD_STAGE_ACTION_LABELS, MEMBER_ROLE_LABELS, STAGE_EVALUATOR_LABELS, STAGE_STATE_LABELS, type AdminApplicantDetail, type StageState } from '@radar/contracts';
import { Alert, Avatar, Badge, Card, cn } from '@radar/ui';
import { Check, CircleDot, Clock3, Lock, PauseCircle } from 'lucide-react';
import { scoreText } from '@/components/coach/bits';
import { AnswerList } from '@/components/company/application';
import { ProfileFacts } from '@/components/company/profile-facts';
import { fmtScore } from '@/components/council/bits';
import { OutcomeBadge } from '@/components/council/outcome';
import { CouncilResultCard, EarlierResults } from '@/components/council/result-card';
import { formatJalaliDate, toPersianDigits } from '@/lib/format';
import { adminFileBase, StandingBadge } from './bits';
import { DecisionPanel } from './decision-panel';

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

const STATE_ICON: Record<StageState, React.ReactNode> = {
  done: <Check className="size-4" aria-hidden />,
  current: <CircleDot className="size-4" aria-hidden />,
  held: <PauseCircle className="size-4" aria-hidden />,
  upcoming: <Lock className="size-3.5" aria-hidden />,
};
const STATE_CLASS: Record<StageState, string> = {
  done: 'bg-success/12 text-success',
  current: 'bg-primary-soft text-link',
  held: 'bg-warning/15 text-warning',
  upcoming: 'bg-surface-2 text-muted',
};

/** The announced decision as it was sent, with the conditions' progress. */
function DecisionCard({ d }: { d: NonNullable<AdminApplicantDetail['decision']> }) {
  return (
    <Section title="نتیجه‌ی اعلام‌شده" note={`${day(d.announcedAt)}${d.announcedBy ? ` · ${d.announcedBy.fullName}` : ''}`} id="decision">
      <div className="space-y-3 px-5 py-5">
        <div className="flex flex-wrap items-center gap-3">
          <OutcomeBadge outcome={d.outcome} className="text-sm" />
          <span className="text-[13px] text-muted">
            {d.basis === 'held_stage' ? `رد در مرحله‌ی «${d.stage?.label ?? '—'}»` : d.score !== null ? `میانگین شورا ${fmtScore(d.score)}` : ''}
          </span>
        </div>
        <div className="rounded-control bg-surface-2 px-4 py-3">
          <div className="text-[13px] font-medium text-muted">پیامی که شرکت دید: «{COMPANY_OUTCOME_TITLES[d.outcome]}»</div>
          <p className="mt-1.5 whitespace-pre-line break-words text-[14.5px] leading-7 text-text">{d.message}</p>
        </div>
      </div>
      {d.conditions.length ? (
        <>
          <div className="border-t border-border px-5 py-3 text-sm font-semibold text-text-strong">
            شرط‌های پذیرش
            <span className="ms-2 font-normal text-muted">{d.conditionsMetAt ? `همه تأیید شد · ${day(d.conditionsMetAt)}` : `${n(d.conditions.filter((c) => c.status === 'met').length)} از ${n(d.conditions.length)} تأیید شده`}</span>
          </div>
          <ol className="divide-y divide-border border-t border-border">
            {d.conditions.map((c, i) => (
              <li key={c.id} className="flex flex-col gap-1.5 px-5 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="min-w-0">
                  <div className="font-medium text-text-strong">{n(i + 1)}. {c.title}</div>
                  <p className="mt-0.5 text-[13.5px] leading-6 text-muted">{c.description}</p>
                  {c.evidence ? <p className="mt-0.5 text-[13px] text-muted">مدرک لازم: {c.evidence}</p> : null}
                </div>
                <Badge tone={c.status === 'met' ? 'success' : c.status === 'needs_changes' ? 'warning' : c.status === 'submitted' ? 'primary' : 'neutral'} dot className="shrink-0 self-start whitespace-nowrap">{CONDITION_STATUS_LABELS[c.status]}</Badge>
              </li>
            ))}
          </ol>
        </>
      ) : null}
    </Section>
  );
}

/** One applicant for the admin (Admin spec §4.3 B, P-41): every internal result and the next step. */
export function ApplicantDetail({ d }: { d: AdminApplicantDetail }) {
  const council = d.stages.find((s) => s.kind === 'council');
  return (
    <div className="space-y-6">
      <Card className="p-5 md:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar name={d.company.name} size={56} />
            <div className="min-w-0">
              <h1 className="text-2xl font-bold md:text-[28px]">{d.company.name}</h1>
              <p className="mt-1 text-muted">{[d.program.title, d.submittedAt ? `درخواست ${day(d.submittedAt)}` : null].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
          {d.decision ? <OutcomeBadge outcome={d.decision.outcome} className="self-start text-sm sm:self-center" /> : <StandingBadge standing={d.standing} />}
        </div>
      </Card>

      <DecisionPanel d={d} />
      {d.next === 'none' && !d.decision ? (
        <Alert tone="info" icon={<Clock3 aria-hidden />} title="در جریان ارزیابی">کار این متقاضی فعلاً با ارزیاب‌های مرحله‌ی «{d.stages.find((s) => s.state === 'current')?.label ?? '—'}» است. هر وقت به شما نیاز باشد، در «نیاز به اقدام شما» می‌آید.</Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0 space-y-6">
          {d.decision ? <DecisionCard d={d.decision} /> : null}
          {d.council.result ? <CouncilResultCard result={d.council.result} footer={null} /> : null}
          {d.council.comments.length ? (
            <Section title="جمع‌بندی اعضای شورا" note="داخلی؛ به شرکت نشان داده نمی‌شود.">
              <ul className="divide-y divide-border">
                {d.council.comments.map((c) => {
                  const m = d.council.members.find((x) => x.member.id === c.member.id);
                  return (
                    <li key={c.member.id} className="px-5 py-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-text-strong">{c.member.fullName}</span>
                        {m?.score !== null && m?.score !== undefined ? <span className="font-semibold tabular text-text-strong">{fmtScore(m.score)}</span> : null}
                      </div>
                      <p className="mt-2 whitespace-pre-line break-words rounded-control bg-surface-2 px-3.5 py-2.5 text-[14px] leading-7 text-text">{c.comment}</p>
                    </li>
                  );
                })}
              </ul>
            </Section>
          ) : null}
          <EarlierResults items={d.evaluations} title="نتیجه‌ی مراحل ارزیابی" note="ارزیابی‌های ثبت‌شده با جمع‌بندی هر ارزیاب؛ داخلی است." />
          {d.application.form ? (
            <AnswerList form={d.application.form.definition} answers={d.application.answers} files={d.application.files} fileBase={adminFileBase(d.program.id, d.applicationId)} title="درخواست متقاضی" note={`نسخه‌ی ${n(d.application.form.version)} فرم «${d.application.form.name}»`} />
          ) : null}
          {d.profile ? (
            <Section title="پروفایل شرکت" note="همان‌طور که هنگام ارسال درخواست ثبت شد.">
              <ProfileFacts p={d.profile} />
            </Section>
          ) : null}
        </div>

        <div className="min-w-0 space-y-6">
          <Section title="مراحل پذیرش">
            <ol className="space-y-0 px-5 py-4">
              {d.stages.map((s, i) => (
                <li key={s.kind} className="relative flex gap-3 pb-4 last:pb-0">
                  {i < d.stages.length - 1 ? <span className="absolute start-[15px] top-8 bottom-0 w-px bg-border" aria-hidden /> : null}
                  <span className={cn('relative grid size-8 shrink-0 place-items-center rounded-full', STATE_CLASS[s.state])}>{STATE_ICON[s.state]}</span>
                  <div className="min-w-0 flex-1 pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-2">
                      <span className="font-medium text-text-strong">{s.label}</span>
                      <span className={cn('text-[13px]', s.state === 'held' ? 'text-warning' : 'text-muted')}>{STAGE_STATE_LABELS[s.state]}</span>
                    </div>
                    <div className="text-[13px] text-muted">
                      {s.kind === 'council' && council?.council
                        ? `${n(d.council.submitted)} از ${n(d.council.members.length)} عضو`
                        : s.evaluation?.status === 'submitted'
                          ? `${s.scored ? scoreText(s.evaluation.score, s.evaluation.scale) : 'بدون امتیاز'} · ${s.evaluation.evaluator?.fullName ?? ''}`
                          : s.evaluatorRole
                            ? STAGE_EVALUATOR_LABELS[s.evaluatorRole]
                            : s.kind === 'application' ? 'شرکت' : ''}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </Section>

          {d.heldDecisions.length ? (
            <Section title="تصمیم‌های مدیر" note="داخلی">
              <ul className="divide-y divide-border">
                {d.heldDecisions.map((h) => (
                  <li key={h.stage} className="px-5 py-3.5">
                    <div className="font-medium text-text-strong">{h.label}: {HELD_STAGE_ACTION_LABELS[h.action]}</div>
                    <div className="text-[13px] text-muted">{[h.decidedBy?.fullName, day(h.decidedAt)].filter(Boolean).join(' · ')}</div>
                    <p className="mt-1.5 text-[14px] leading-7 text-text">{h.note}</p>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          {d.council.members.length ? (
            <Section title="اعضای شورا" note={`${n(d.council.submitted)} از ${n(d.council.members.length)} ثبت کرده‌اند`}>
              <ul className="divide-y divide-border">
                {d.council.members.map((m) => (
                  <li key={m.member.id} className="flex items-center gap-3 px-5 py-3">
                    <Avatar name={m.member.fullName} size={32} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-text-strong">{m.member.fullName}</div>
                      <div className="text-[13px] text-muted">{m.submittedAt ? `ثبت ${day(m.submittedAt)}` : m.state === 'draft' ? 'در حال ارزیابی' : 'شروع نکرده'}</div>
                    </div>
                    {m.score !== null ? <span className="font-semibold tabular text-text-strong">{fmtScore(m.score)}</span> : m.state === 'submitted' ? <Badge tone="success" dot>ثبت کرد</Badge> : null}
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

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
        </div>
      </div>
    </div>
  );
}
