'use client';

import type { CoachAdmissionPage, CoachAdmissionRow } from '@radar/contracts';
import { Avatar, Badge, Button, buttonVariants, StatePanel, Table, TBody, TD, TH, THead, TR } from '@radar/ui';
import { ClipboardCheck, Lock, MessageSquareWarning, PenLine, SearchX, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, type ClientApiError } from '@/lib/client-api';
import { formatJalaliDate, toPersianDigits } from '@/lib/format';
import { COACH_ADMISSION, coachCompanyHref, coachEvaluationHref } from './bits';

const n = (v: number) => toPersianDigits(String(v));
const day = (iso: string) => formatJalaliDate(new Date(iso), { day: 'numeric', month: 'long' });

function StageBadge({ r }: { r: CoachAdmissionRow }) {
  if (!r.current) return <Badge tone="neutral">—</Badge>;
  if (r.current.state === 'held') return <Badge tone="warning" dot>{r.current.label}: زیر حد نصاب</Badge>;
  return <Badge tone={r.actionable || r.formMissing ? 'primary' : 'neutral'} dot className="whitespace-nowrap">{r.current.label}</Badge>;
}

function Action({ r }: { r: CoachAdmissionRow }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (r.formMissing) return <span className="inline-flex items-center gap-1 text-[13px] text-warning"><TriangleAlert className="size-4" aria-hidden /> فرم مرحله تعیین نشده</span>;
  if (!r.actionable) return <Link href={coachCompanyHref(r.company.id)} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>پرونده</Link>;
  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      const { id } = await api<{ id: string }>(`/coach/admission/applications/${r.applicationId}/evaluations`, { method: 'POST', body: { stage: r.current!.kind } });
      router.push(coachEvaluationHref(id));
    } catch (e) {
      setError((e as ClientApiError).message);
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col items-start gap-1">
      <Button size="sm" onClick={go} loading={busy} aria-label={`${r.continuing ? 'ادامه' : 'ارزیابی'} ${r.company.name}`}>
        <PenLine className="size-4" aria-hidden />
        {r.continuing ? 'ادامه' : 'ارزیابی'}
      </Button>
      {error ? <span role="alert" className="text-[12.5px] text-danger">{error}</span> : null}
    </div>
  );
}

function Busy({ r }: { r: CoachAdmissionRow }) {
  if (!r.inProgressBy) return null;
  return <span className="inline-flex items-center gap-1 whitespace-nowrap text-[12.5px] text-muted"><Lock className="size-3.5" aria-hidden /> در دست {r.inProgressBy.fullName}</span>;
}

/** Applicants in the coach's programs with the stage each is in (Coach spec §3.3 A). */
export function AdmissionList({ data, filtered }: { data: CoachAdmissionPage; filtered: boolean }) {
  if (!data.rows.length) {
    return (
      <StatePanel
        className="py-14"
        icon={filtered ? <SearchX aria-hidden /> : <ClipboardCheck aria-hidden />}
        title={filtered ? 'متقاضی‌ای با این مشخصات نیست' : data.programs.length ? 'کاری در صف کوچ‌ها نیست' : 'هنوز کوچ برنامه‌ای نیستید'}
        description={
          filtered
            ? 'جست‌وجو یا فیلترها را تغییر دهید.'
            : data.programs.length
              ? 'متقاضی‌هایی که به مرحله‌ی کوچ‌ها (مثل بررسی رزومه یا مصاحبه‌ی اولیه) برسند این‌جا می‌آیند.'
              : 'مدیر برنامه شما را به کادر برنامه اضافه می‌کند.'
        }
        action={filtered ? <Link href={COACH_ADMISSION} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>پاک کردن فیلترها</Link> : undefined}
      />
    );
  }
  return (
    <>
      <div className="hidden md:block">
        <Table aria-label="متقاضیان">
          <THead>
            <tr>
              <TH>شرکت</TH>
              <TH>مرحله‌ی فعلی</TH>
              <TH>پیشرفت</TH>
              <TH>تکمیلی</TH>
              <TH><span className="sr-only">اقدام</span></TH>
            </tr>
          </THead>
          <TBody>
            {data.rows.map((r) => (
              <TR key={r.applicationId} className="align-middle hover:bg-surface-2/60">
                <TD>
                  <div className="flex items-center gap-3">
                    <Avatar name={r.company.name} size={36} />
                    <div className="min-w-0">
                      <Link href={coachCompanyHref(r.company.id)} className="font-medium text-text-strong hover:underline">{r.company.name}</Link>
                      <div className="text-[13px] text-muted">{[r.programTitle, r.submittedAt ? `ارسال ${day(r.submittedAt)}` : null].filter(Boolean).join(' · ')}{r.mine ? ' · تگ شما' : ''}</div>
                    </div>
                  </div>
                </TD>
                <TD>
                  <div className="flex flex-col items-start gap-1">
                    <StageBadge r={r} />
                    <Busy r={r} />
                  </div>
                </TD>
                <TD className="tabular text-muted">{n(r.doneCount)} از {n(r.stageCount)}</TD>
                <TD>{r.openRequests ? <Badge tone="warning" className="whitespace-nowrap">{n(r.openRequests)} باز</Badge> : <span className="text-muted">—</span>}</TD>
                <TD><Action r={r} /></TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </div>
      <ul className="divide-y divide-border md:hidden">
        {data.rows.map((r) => (
          <li key={r.applicationId} className="space-y-3 px-4 py-4">
            <div className="flex items-center gap-3">
              <Avatar name={r.company.name} size={36} />
              <div className="min-w-0 flex-1">
                <Link href={coachCompanyHref(r.company.id)} className="block truncate font-medium text-text-strong">{r.company.name}</Link>
                <div className="truncate text-[13px] text-muted">{r.programTitle}</div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
              <StageBadge r={r} />
              <span className="tabular">{n(r.doneCount)} از {n(r.stageCount)} مرحله</span>
              {r.openRequests ? <span className="inline-flex items-center gap-1 text-warning"><MessageSquareWarning className="size-4" aria-hidden />{n(r.openRequests)} درخواست باز</span> : null}
              <Busy r={r} />
            </div>
            <Action r={r} />
          </li>
        ))}
      </ul>
    </>
  );
}
