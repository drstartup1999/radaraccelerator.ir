'use client';

import { REPORT_STATUS_LABELS, REPORT_VERDICT_LABELS, type AnswerValue, type Answers, type FileMeta, type FormDefinition, type FormField, type ReportRow, type ReportStatus, type ReportSubmissionView, type UpcomingReport } from '@radar/contracts';
import { Badge, cn } from '@radar/ui';
import { CalendarClock, ChevronDown, ChevronLeft, FileBarChart } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { jalaliDay } from '@/components/admin/programs/bits';
import { DueText, FileChip, dayTime, n } from '@/components/tasks/bits';

const TONE: Record<ReportStatus, 'neutral' | 'primary' | 'warning' | 'success'> = { not_started: 'neutral', draft: 'neutral', submitted: 'primary', revision: 'warning', accepted: 'success' };
/** Staff read the same statuses from their side. */
const STAFF_LABELS: Record<ReportStatus, string> = { ...REPORT_STATUS_LABELS, not_started: 'هنوز ارسال نشده', draft: 'پیش‌نویس شرکت', submitted: 'منتظر بررسی شما', revision: 'منتظر اصلاح شرکت' };

export function ReportStatusBadge({ status, staff }: { status: ReportStatus; staff?: boolean }) {
  return <Badge dot tone={TONE[status]} className="whitespace-nowrap">{(staff ? STAFF_LABELS : REPORT_STATUS_LABELS)[status]}</Badge>;
}

export const periodText = (r: Pick<ReportRow, 'period' | 'periods'>) => (r.periods > 1 ? `دوره‌ی ${n(r.period)} از ${n(r.periods)}` : 'یک‌باره');
export const rowKey = (r: Pick<ReportRow, 'activityId' | 'dueOn'>) => `${r.activityId}~${r.dueOn}`;

const FILTERS: { key: string; label: string; match: (s: ReportStatus) => boolean }[] = [
  { key: 'todo', label: 'در جریان', match: (s) => s !== 'accepted' },
  { key: 'done', label: 'تأییدشده', match: (s) => s === 'accepted' },
  { key: 'all', label: 'همه', match: () => true },
];

/** Reports by period with status filters; rows link to the report (company or coach). */
export function ReportList({ reports, href, staff, empty }: { reports: ReportRow[]; href: (key: string) => string; staff?: boolean; empty: { title: string; text: string } }) {
  const [filter, setFilter] = useState('todo');
  const f = FILTERS.find((x) => x.key === filter)!;
  const shown = reports.filter((r) => f.match(r.status));
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3" role="group" aria-label="فیلتر گزارش‌ها">
        {FILTERS.map((x) => (
          <button key={x.key} type="button" aria-pressed={filter === x.key} onClick={() => setFilter(x.key)} className={cn('inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[14px] transition-colors', filter === x.key ? 'border-primary bg-primary-soft font-semibold text-text-strong' : 'border-border text-muted hover:text-text')}>
            {x.label} <span className="tabular text-[12.5px]">{n(reports.filter((r) => x.match(r.status)).length)}</span>
          </button>
        ))}
      </div>
      {shown.length ? (
        <ul className="divide-y divide-border">
          {shown.map((r) => (
            <li key={rowKey(r)}>
              <Link href={href(rowKey(r))} className="flex items-center gap-4 px-5 py-4 hover:bg-surface-2/60">
                <span className={cn('grid size-10 shrink-0 place-items-center rounded-[12px]', r.status === 'accepted' ? 'bg-success-soft text-success' : r.status === 'revision' ? 'bg-warning-soft text-warning' : 'bg-surface-2 text-muted')}>
                  <FileBarChart className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-text-strong">{r.activityTitle}</span>
                    <ReportStatusBadge status={r.status} staff={staff} />
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                    <DueText dueOn={r.dueOn} overdue={r.overdue} />
                    <span className="text-muted">{periodText(r)}</span>
                    {r.submissions ? <span className="text-muted">{n(r.submissions)} ارسال</span> : null}
                  </div>
                </div>
                <ChevronLeft className="size-5 shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center px-6 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-[14px] bg-primary-soft text-link"><FileBarChart className="size-6" aria-hidden /></span>
          <div className="mt-4 font-semibold text-text-strong">{reports.length ? 'گزارشی در این دسته نیست' : empty.title}</div>
          <p className="mt-1 max-w-md text-sm leading-7 text-muted">{reports.length ? 'دسته‌ی دیگری را انتخاب کنید.' : empty.text}</p>
        </div>
      )}
    </div>
  );
}

/** Next periods that are not open yet. */
export function UpcomingReports({ items }: { items: UpcomingReport[] }) {
  if (!items.length) return null;
  return (
    <div className="border-t border-border px-5 py-4">
      <h3 className="text-[14.5px] font-semibold text-text-strong">دوره‌های بعدی</h3>
      <ul className="mt-2 space-y-1.5 text-[14px]">
        {items.map((u) => (
          <li key={`${u.activityId}-${u.dueOn}`} className="flex flex-wrap items-center gap-2 text-muted">
            <CalendarClock className="size-4 shrink-0" aria-hidden />
            <span className="text-text">{u.activityTitle}</span>
            <span>· مهلت {jalaliDay(u.dueOn)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function valueText(f: FormField, v: AnswerValue | undefined): string | null {
  if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return null;
  switch (f.type) {
    case 'yes_no':
      return v === true ? 'بله' : 'خیر';
    case 'single_choice':
      return f.options?.find((o) => o.id === v)?.label ?? String(v);
    case 'multi_choice':
      return (v as string[]).map((id) => f.options?.find((o) => o.id === id)?.label ?? id).join('، ');
    case 'date':
      return jalaliDay(String(v));
    case 'number':
      return n(Number(v));
    default:
      return String(v);
  }
}

/** A filled form, read-only: every question with its answer; files as download links. */
export function AnswersView({ definition, answers, files, fileHref }: { definition: FormDefinition; answers: Answers; files: Record<string, FileMeta>; fileHref: (id: string) => string }) {
  let q = 0;
  return (
    <div className="space-y-6">
      {definition.sections.map((s) => (
        <section key={s.id} className="space-y-4">
          <h3 className="border-b border-border pb-2 font-semibold text-text-strong">{s.title}</h3>
          <dl className="space-y-4">
            {s.fields.map((f) => {
              q += 1;
              const v = answers[f.id];
              const ids = f.type === 'file' && Array.isArray(v) ? (v as string[]) : [];
              const text = f.type === 'file' ? null : valueText(f, v);
              return (
                <div key={f.id}>
                  <dt className="text-[14px] text-muted">{n(q)}. {f.label}</dt>
                  <dd className="mt-1">
                    {f.type === 'file' ? (
                      ids.length ? <ul className="space-y-1.5">{ids.map((id) => (files[id] ? <FileChip key={id} f={files[id]!} href={fileHref(id)} /> : null))}</ul> : <span className="text-muted">بدون فایل</span>
                    ) : text ? (
                      <p className="whitespace-pre-line break-words text-[15px] leading-7 text-text-strong">{text}</p>
                    ) : (
                      <span className="text-muted">بی‌پاسخ</span>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      ))}
    </div>
  );
}

/** Every submission, newest first, with the reviewer's outcome (Company spec §13.4 B–C, Coach spec §3.4 D). */
export function ReportHistory({ list, definition, files, fileHref, openFirst, children }: { list: ReportSubmissionView[]; definition: FormDefinition | null; files: Record<string, FileMeta>; fileHref: (id: string) => string; openFirst?: boolean; children?: (s: ReportSubmissionView) => React.ReactNode }) {
  if (!list.length) return <p className="px-5 py-6 text-sm text-muted">هنوز گزارشی ارسال نشده است.</p>;
  return (
    <ol className="divide-y divide-border">
      {list.map((s, i) => (
        <li key={s.id} className="px-5 py-4" aria-label={`ارسال ${n(s.number)}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-semibold text-text-strong">ارسال {n(s.number)}</div>
            <div className="text-[13px] text-muted">{[s.submittedBy?.fullName, dayTime(s.submittedAt)].filter(Boolean).join(' · ')}</div>
          </div>
          {s.review ? (
            <div className={cn('mt-3 rounded-control px-4 py-3', s.review.verdict === 'accepted' ? 'bg-success-soft' : 'bg-warning-soft')}>
              <div className={cn('text-[13.5px] font-semibold', s.review.verdict === 'accepted' ? 'text-success' : 'text-warning')}>
                {REPORT_VERDICT_LABELS[s.review.verdict]}
                <span className="font-normal text-muted"> · {[s.review.by?.fullName, dayTime(s.review.at)].filter(Boolean).join(' · ')}</span>
              </div>
              {s.review.feedback ? <p className="mt-1 whitespace-pre-line break-words text-[14.5px] leading-7 text-text">{s.review.feedback}</p> : null}
            </div>
          ) : null}
          {definition ? (
            <details className="group mt-3" open={openFirst && i === 0}>
              <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[14px] text-link hover:underline">
                <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden /> پاسخ‌های این ارسال
              </summary>
              <div className="mt-3 rounded-card border border-border p-4">
                <AnswersView definition={definition} answers={s.answers} files={files} fileHref={fileHref} />
              </div>
            </details>
          ) : null}
          {!s.review && children ? children(s) : null}
        </li>
      ))}
    </ol>
  );
}

/** Tabs of Company › «وظایف و گزارش‌دهی»: tasks and periodic reports. */
export function CompanyTasksTabs({ active, owed }: { active: 'tasks' | 'reports'; owed?: number }) {
  const tabs = [
    { key: 'tasks', label: 'وظایف', href: '/workspace/tasks' },
    { key: 'reports', label: 'گزارش‌های دوره‌ای', href: '/workspace/tasks/reports' },
  ] as const;
  return (
    <nav aria-label="بخش‌های وظایف و گزارش‌دهی" className="flex gap-1 overflow-x-auto border-b border-border">
      {tabs.map((t) => (
        <Link key={t.key} href={t.href} aria-current={active === t.key ? 'page' : undefined} className={cn('-mb-px flex h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-[14.5px] transition-colors', active === t.key ? 'border-primary font-semibold text-text-strong' : 'border-transparent text-muted hover:text-text')}>
          {t.label}
          {t.key === 'reports' && owed ? <span className="rounded-full bg-primary px-2 text-xs text-black tabular">{n(owed)}</span> : null}
        </Link>
      ))}
    </nav>
  );
}
