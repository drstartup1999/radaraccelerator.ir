import type { AdminApplicantRow, AdminApplicantsPage, ApplicantFilter } from '@radar/contracts';
import { Avatar, buttonVariants, StatePanel, Table, TBody, TD, TH, THead, TR } from '@radar/ui';
import { ChevronLeft, Inbox, SearchX } from 'lucide-react';
import Link from 'next/link';
import { fmtScore } from '@/components/council/bits';
import { OutcomeBadge } from '@/components/council/outcome';
import { formatJalaliDate, toPersianDigits } from '@/lib/format';
import { applicantHref, applicantsHref, StandingBadge } from './bits';

const day = (iso: string) => formatJalaliDate(new Date(iso), { day: 'numeric', month: 'long' });
const EMPTY: Record<ApplicantFilter, [string, string]> = {
  action: ['کاری منتظر شما نیست', 'متقاضیان زیر حد نصاب و نتیجه‌های آماده‌ی اعلام این‌جا می‌آیند.'],
  in_progress: ['متقاضی‌ای در جریان ارزیابی نیست', 'درخواست‌های ارسال‌شده تا رسیدن نتیجه‌ی شورا این‌جا هستند.'],
  announced: ['هنوز نتیجه‌ای اعلام نشده', 'بعد از اعلام، نتیجه در فضای کاری شرکت دیده می‌شود و این‌جا می‌ماند.'],
  all: ['هنوز درخواستی ارسال نشده', 'درخواست‌های ارسال‌شده‌ی این برنامه این‌جا می‌آیند.'],
};

/** Where the applicant stands, in one line under the badge. */
function Detail({ r }: { r: AdminApplicantRow }) {
  if (r.decision) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <OutcomeBadge outcome={r.decision.outcome} />
        <span className="text-[13px] text-muted">
          اعلام {day(r.decision.announcedAt)}
          {r.decision.outcome === 'conditional' ? (r.decision.conditionsOpen ? ` · ${toPersianDigits(String(r.decision.conditionsOpen))} شرط باز` : ' · شرط‌ها تأیید شد') : ''}
        </span>
      </div>
    );
  }
  if (r.result) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <OutcomeBadge outcome={r.result.outcome} />
        <span className="text-[13px] tabular text-muted">میانگین شورا {fmtScore(r.result.score)}</span>
      </div>
    );
  }
  return (
    <span className="text-[13px] text-muted">
      {r.stage?.label ?? '—'}
      {r.council ? ` · ${toPersianDigits(String(r.council.submitted))} از ${toPersianDigits(String(r.council.members))} عضو ثبت کرده‌اند` : ''}
    </span>
  );
}

/** Applicants of one program and where each stands (Admin spec §4.3 B). */
export function ApplicantTable({ data, filter, filtered }: { data: AdminApplicantsPage; filter: ApplicantFilter; filtered: boolean }) {
  if (!data.rows.length) {
    const [title, description] = EMPTY[filter];
    return (
      <StatePanel
        className="py-14"
        icon={filtered ? <SearchX aria-hidden /> : <Inbox aria-hidden />}
        title={filtered ? 'متقاضی‌ای با این نام نیست' : title}
        description={filtered ? 'نام دیگری را جست‌وجو کنید.' : description}
        action={filtered ? <Link href={`${applicantsHref(data.program.id)}${filter === 'action' ? '' : `?filter=${filter}`}`} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>پاک کردن جست‌وجو</Link> : undefined}
      />
    );
  }
  return (
    <>
      <div className="hidden md:block">
        <Table aria-label="متقاضیان برنامه">
          <THead>
            <tr>
              <TH>شرکت</TH>
              <TH>وضعیت</TH>
              <TH>جزئیات</TH>
              <TH><span className="sr-only">پرونده</span></TH>
            </tr>
          </THead>
          <TBody>
            {data.rows.map((r) => (
              <TR key={r.applicationId} className="align-middle hover:bg-surface-2/60">
                <TD>
                  <div className="flex items-center gap-3">
                    <Avatar name={r.company.name} size={36} />
                    <div className="min-w-0">
                      <Link href={applicantHref(data.program.id, r.applicationId)} className="font-medium text-text-strong hover:underline">{r.company.name}</Link>
                      <div className="text-[13px] text-muted">{r.submittedAt ? `درخواست ${day(r.submittedAt)}` : '—'}</div>
                    </div>
                  </div>
                </TD>
                <TD><StandingBadge standing={r.standing} /></TD>
                <TD><Detail r={r} /></TD>
                <TD>
                  <Link href={applicantHref(data.program.id, r.applicationId)} className={buttonVariants({ variant: r.standing === 'held' || r.standing === 'ready' ? 'primary' : 'secondary', size: 'sm' })} aria-label={`پرونده‌ی ${r.company.name}`}>
                    {r.standing === 'held' ? 'تصمیم' : r.standing === 'ready' ? 'اعلام نتیجه' : 'پرونده'}
                    <ChevronLeft className="size-4" aria-hidden />
                  </Link>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </div>
      <ul className="divide-y divide-border md:hidden">
        {data.rows.map((r) => (
          <li key={r.applicationId}>
            <Link href={applicantHref(data.program.id, r.applicationId)} className="flex items-start gap-3 px-4 py-4 hover:bg-surface-2/60" aria-label={`پرونده‌ی ${r.company.name}`}>
              <Avatar name={r.company.name} size={36} />
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <div className="truncate font-medium text-text-strong">{r.company.name}</div>
                  <div className="truncate text-[13px] text-muted">{r.submittedAt ? `درخواست ${day(r.submittedAt)}` : '—'}</div>
                </div>
                <StandingBadge standing={r.standing} />
                <Detail r={r} />
              </div>
              <ChevronLeft className="mt-2 size-4 shrink-0 text-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
