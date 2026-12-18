import type { MentorEvaluationFilter, MentorEvaluationsPage } from '@radar/contracts';
import { Avatar, buttonVariants, StatePanel, Table, TBody, TD, TH, THead, TR } from '@radar/ui';
import { ClipboardCheck, FileCheck2, SearchX } from 'lucide-react';
import Link from 'next/link';
import { formatJalaliDate } from '@/lib/format';
import { AssignmentAction } from './assignment-action';
import { MENTOR_EVALUATIONS } from './bits';
import { AssignmentStatus, roleLabel } from './status';

const day = (iso: string) => formatJalaliDate(new Date(iso), { day: 'numeric', month: 'long' });

/** The user's evaluation assignments (Mentor spec §3.4): waiting ones or their submitted results. */
export function EvaluationList({ data, filter, filtered }: { data: MentorEvaluationsPage; filter: MentorEvaluationFilter; filtered: boolean }) {
  const done = filter === 'done';
  if (!data.rows.length) {
    return (
      <StatePanel
        className="py-14"
        icon={filtered ? <SearchX aria-hidden /> : done ? <FileCheck2 aria-hidden /> : <ClipboardCheck aria-hidden />}
        title={filtered ? 'موردی با این مشخصات نیست' : !data.programs.length ? 'هنوز در کادر برنامه‌ای نیستید' : done ? 'هنوز ارزیابی‌ای ثبت نکرده‌اید' : 'ارزیابی‌ای منتظر شما نیست'}
        description={
          filtered
            ? 'جست‌وجو یا برنامه را تغییر دهید.'
            : !data.programs.length
              ? 'مدیر برنامه شما را به‌عنوان منتور یا ارزیاب به کادر برنامه اضافه می‌کند.'
              : done
                ? 'ارزیابی‌هایی که ثبت کنید این‌جا می‌مانند و همیشه قابل مشاهده‌اند.'
                : 'وقتی متقاضی‌ای به مرحله‌ای برسد که مدیر به نقش شما سپرده، این‌جا می‌آید.'
        }
        action={filtered ? <Link href={done ? `${MENTOR_EVALUATIONS}?filter=done` : MENTOR_EVALUATIONS} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>پاک کردن فیلترها</Link> : undefined}
      />
    );
  }
  const when = (iso: string | null) => (iso ? `${done ? 'ثبت' : 'رسیده'} ${day(iso)}` : null);
  return (
    <>
      <div className="hidden md:block">
        <Table aria-label={done ? 'ارزیابی‌های ثبت‌شده' : 'ارزیابی‌های در انتظار'}>
          <THead>
            <tr>
              <TH>شرکت</TH>
              <TH>مرحله</TH>
              <TH>{done ? 'نتیجه' : 'وضعیت'}</TH>
              <TH>{done ? 'تاریخ ثبت' : 'تاریخ'}</TH>
              <TH><span className="sr-only">اقدام</span></TH>
            </tr>
          </THead>
          <TBody>
            {data.rows.map((a) => (
              <TR key={`${a.applicationId}-${a.stage.kind}`} className="align-middle hover:bg-surface-2/60">
                <TD>
                  <div className="flex items-center gap-3">
                    <Avatar name={a.company.name} size={36} />
                    <div className="min-w-0">
                      <div className="font-medium text-text-strong">{a.company.name}</div>
                      <div className="text-[13px] text-muted">{a.programTitle}</div>
                    </div>
                  </div>
                </TD>
                <TD>
                  <div className="font-medium text-text">{a.stage.label}</div>
                  <div className="text-[13px] text-muted">به‌عنوان {roleLabel(a)}</div>
                </TD>
                <TD><AssignmentStatus a={a} /></TD>
                <TD className="whitespace-nowrap text-muted">{a.at ? day(a.at) : '—'}</TD>
                <TD><AssignmentAction a={a} /></TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </div>
      <ul className="divide-y divide-border md:hidden">
        {data.rows.map((a) => (
          <li key={`${a.applicationId}-${a.stage.kind}`} className="space-y-3 px-4 py-4">
            <div className="flex items-center gap-3">
              <Avatar name={a.company.name} size={36} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium text-text-strong">{a.company.name}</div>
                <div className="truncate text-[13px] text-muted">{a.programTitle}</div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
              <span className="font-medium text-text">{a.stage.label}</span>
              <AssignmentStatus a={a} />
              {when(a.at) ? <span>{when(a.at)}</span> : null}
            </div>
            <AssignmentAction a={a} compact />
          </li>
        ))}
      </ul>
    </>
  );
}
