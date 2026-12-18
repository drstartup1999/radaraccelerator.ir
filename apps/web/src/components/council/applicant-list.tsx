import type { CouncilAdmissionPage, CouncilFilter } from '@radar/contracts';
import { Avatar, buttonVariants, StatePanel, Table, TBody, TD, TH, THead, TR } from '@radar/ui';
import { ChevronLeft, Gavel, SearchX, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { formatJalaliDate } from '@/lib/format';
import { ApplicantStatus } from './applicant-status';
import { COUNCIL_ADMISSION, councilApplicantHref } from './bits';

const day = (iso: string) => formatJalaliDate(new Date(iso), { day: 'numeric', month: 'long' });
const EMPTY: Record<CouncilFilter, [string, string]> = {
  todo: ['ارزیابی‌ای منتظر شما نیست', 'متقاضیانی که همه‌ی مراحل قبلی را گذرانده‌اند این‌جا می‌آیند تا هر عضو جداگانه ارزیابی کند.'],
  waiting: ['پرونده‌ای منتظر اعضای دیگر نیست', 'پرونده‌هایی که ارزیابی خودتان را ثبت کرده‌اید و منتظر بقیه‌ی اعضا هستند این‌جا می‌مانند.'],
  decided: ['هنوز نتیجه‌ای حساب نشده', 'وقتی همه‌ی اعضا ارزیابی را ثبت کنند، میانگین و نتیجه خودکار حساب می‌شود و این‌جا می‌آید.'],
};

/** Applicants at the council stage (Council spec §3.2 "Applicant List"). */
export function ApplicantList({ data, filter, filtered }: { data: CouncilAdmissionPage; filter: CouncilFilter; filtered: boolean }) {
  if (!data.rows.length) {
    const [title, description] = !data.programs.length ? ['هنوز عضو شورای برنامه‌ای نیستید', 'مدیر برنامه شما را به کادر برنامه اضافه می‌کند.'] : EMPTY[filter];
    return (
      <StatePanel
        className="py-14"
        icon={filtered ? <SearchX aria-hidden /> : <Gavel aria-hidden />}
        title={filtered ? 'پرونده‌ای با این مشخصات نیست' : title}
        description={filtered ? 'جست‌وجو یا برنامه را تغییر دهید.' : description}
        action={filtered ? <Link href={filter === 'todo' ? COUNCIL_ADMISSION : `${COUNCIL_ADMISSION}?filter=${filter}`} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>پاک کردن فیلترها</Link> : undefined}
      />
    );
  }
  return (
    <>
      <div className="hidden md:block">
        <Table aria-label="متقاضیان مرحله‌ی شورا">
          <THead>
            <tr>
              <TH>شرکت</TH>
              <TH>{filter === 'decided' ? 'نتیجه' : 'وضعیت ارزیابی'}</TH>
              <TH>رسیدن به شورا</TH>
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
                      <Link href={councilApplicantHref(r.applicationId)} className="font-medium text-text-strong hover:underline">{r.company.name}</Link>
                      <div className="text-[13px] text-muted">{r.programTitle}</div>
                    </div>
                  </div>
                </TD>
                <TD>
                  <ApplicantStatus r={r} />
                  {!r.formReady && !r.result ? <div className="mt-1 inline-flex items-center gap-1 text-[12.5px] text-warning"><TriangleAlert className="size-3.5" aria-hidden /> فرم شورا تعیین نشده</div> : null}
                </TD>
                <TD className="whitespace-nowrap text-muted">{r.reachedAt ? day(r.reachedAt) : '—'}</TD>
                <TD>
                  <Link href={councilApplicantHref(r.applicationId)} className={buttonVariants({ variant: filter === 'todo' ? 'primary' : 'secondary', size: 'sm' })} aria-label={`پرونده‌ی ${r.company.name}`}>
                    پرونده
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
            <Link href={councilApplicantHref(r.applicationId)} className="flex items-start gap-3 px-4 py-4 hover:bg-surface-2/60" aria-label={`پرونده‌ی ${r.company.name}`}>
              <Avatar name={r.company.name} size={36} />
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <div className="truncate font-medium text-text-strong">{r.company.name}</div>
                  <div className="truncate text-[13px] text-muted">{r.programTitle}{r.reachedAt ? ` · ${day(r.reachedAt)}` : ''}</div>
                </div>
                <ApplicantStatus r={r} />
              </div>
              <ChevronLeft className="mt-2 size-4 shrink-0 text-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
