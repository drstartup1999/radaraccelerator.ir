'use client';

import {
  COMPANY_DOC_MAX_MB,
  TASK_MAX_FILES,
  TASK_PRIORITY_LABELS,
  TASK_SOURCE_LABELS,
  TASK_STATUS_LABELS,
  TASK_VERDICT_LABELS,
  type FileMeta,
  type TaskPriority,
  type TaskRow,
  type TaskStatus,
  type TaskSubmissionView,
} from '@radar/contracts';
import { Alert, Badge, Button, cn } from '@radar/ui';
import { CalendarClock, ChevronLeft, FileText, ListChecks, Paperclip, TriangleAlert, UserRound, X } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { jalaliDay } from '@/components/admin/programs/bits';
import { apiUpload, type ClientApiError } from '@/lib/client-api';
import { formatBytes, formatJalaliDate, toPersianDigits } from '@/lib/format';

export const n = (v: number) => toPersianDigits(String(v));
export const day = (iso: string) => formatJalaliDate(new Date(iso), { day: 'numeric', month: 'long', year: 'numeric' });
export const dayTime = (iso: string) => new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' }).format(new Date(iso));

export { COMPANY_TASKS, companyTaskHref, coachTasksHref, coachTaskHref, companyFileHref } from './paths';

const STATUS_TONE: Record<TaskStatus, 'neutral' | 'primary' | 'warning' | 'success' | 'danger'> = { open: 'neutral', submitted: 'primary', revision: 'warning', done: 'success', cancelled: 'neutral' };
/** Staff read the same statuses from their side. */
const STAFF_LABELS: Record<TaskStatus, string> = { ...TASK_STATUS_LABELS, open: 'منتظر شرکت', submitted: 'منتظر بررسی شما', revision: 'منتظر اصلاح شرکت' };

export function TaskStatusBadge({ status, staff }: { status: TaskStatus; staff?: boolean }) {
  return <Badge dot tone={STATUS_TONE[status]} className="whitespace-nowrap">{(staff ? STAFF_LABELS : TASK_STATUS_LABELS)[status]}</Badge>;
}

export function PriorityText({ p }: { p: TaskPriority }) {
  return <span className={cn('whitespace-nowrap', p === 'high' ? 'font-medium text-warning' : 'text-muted')}>اولویت {TASK_PRIORITY_LABELS[p]}</span>;
}

export function DueText({ dueOn, overdue }: { dueOn: string | null; overdue: boolean }) {
  if (!dueOn) return <span className="text-muted">بدون مهلت</span>;
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap', overdue ? 'text-danger' : 'text-muted')}>
      {overdue ? <TriangleAlert className="size-3.5" aria-hidden /> : <CalendarClock className="size-3.5" aria-hidden />}
      مهلت {jalaliDay(dueOn)}{overdue ? ' (گذشته)' : ''}
    </span>
  );
}

export function FileChip({ f, href, onRemove }: { f: FileMeta; href: string | null; onRemove?: () => void }) {
  return (
    <li className="flex items-center gap-2 rounded-control border border-border bg-surface px-3 py-2 text-[14px]">
      <FileText className="size-4 shrink-0 text-muted" aria-hidden />
      {href ? <a href={href} dir="auto" className="min-w-0 flex-1 truncate text-right text-link hover:underline">{f.name}</a> : <span dir="auto" className="min-w-0 flex-1 truncate text-right text-text">{f.name}</span>}
      <span className="shrink-0 text-[12.5px] tabular text-muted">{formatBytes(f.size)}</span>
      {onRemove ? (
        <button type="button" onClick={onRemove} className="grid size-8 place-items-center rounded-control text-muted hover:bg-surface-2 hover:text-text" aria-label={`برداشتن ${f.name}`}>
          <X className="size-4" aria-hidden />
        </button>
      ) : null}
    </li>
  );
}

/** Files picked for a task or a submission: upload one by one, remove before sending. */
export function AttachmentPicker({ id, files, setFiles, uploadUrl, fileHref, label = 'پیوست‌ها', max = TASK_MAX_FILES }: { id: string; files: FileMeta[]; setFiles: (f: FileMeta[]) => void; uploadUrl: string; fileHref: (id: string) => string | null; label?: string; max?: number }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  async function upload(list: FileList | null) {
    if (!list?.length) return;
    setError(null);
    let current = files;
    for (const file of Array.from(list).slice(0, max - files.length)) {
      if (file.size > COMPANY_DOC_MAX_MB * 1024 * 1024) {
        setError(`حجم «${file.name}» بیشتر از ${n(COMPANY_DOC_MAX_MB)} مگابایت است.`);
        continue;
      }
      setBusy(true);
      try {
        const meta = await apiUpload<FileMeta>(`${uploadUrl}?name=${encodeURIComponent(file.name)}`, file);
        current = [...current, meta];
        setFiles(current);
      } catch (e) {
        setError((e as ClientApiError).message);
      } finally {
        setBusy(false);
      }
    }
    if (input.current) input.current.value = '';
  }
  return (
    <div>
      <div className="text-sm font-medium text-text-strong">{label} <span className="font-normal text-muted">(اختیاری، تا {n(max)} فایل · PDF، تصویر، Word، Excel، PowerPoint · هر فایل تا {n(COMPANY_DOC_MAX_MB)} مگابایت)</span></div>
      {error ? <Alert tone="danger" title="بارگذاری نشد" className="mt-2">{error}</Alert> : null}
      {files.length ? <ul className="mt-2 space-y-1.5">{files.map((f) => <FileChip key={f.id} f={f} href={fileHref(f.id)} onRemove={() => setFiles(files.filter((x) => x.id !== f.id))} />)}</ul> : null}
      {files.length < max ? (
        <>
          <input ref={input} type="file" multiple className="sr-only" id={id} aria-label={label} tabIndex={-1} onChange={(e) => upload(e.target.files)} accept=".pdf,.jpg,.jpeg,.png,.webp,.docx,.xlsx,.pptx" />
          <Button variant="secondary" size="sm" className="mt-2" onClick={() => input.current?.click()} loading={busy}>
            <Paperclip className="size-4" aria-hidden /> پیوست فایل
          </Button>
        </>
      ) : null}
    </div>
  );
}

/** The task's brief: description, deliverables and the coach's attachments. */
export function TaskBrief({ description, deliverables, resources, fileHref }: { description: string; deliverables: string[]; resources: FileMeta[]; fileHref: (id: string) => string }) {
  return (
    <div className="space-y-4">
      <p className="whitespace-pre-line break-words text-[15px] leading-8 text-text">{description}</p>
      {deliverables.length ? (
        <div>
          <div className="text-sm font-semibold text-text-strong">تحویلی‌های مورد انتظار</div>
          <ul className="mt-2 list-disc space-y-1 pr-5 text-[14.5px] leading-7 text-text">{deliverables.map((d) => <li key={d}>{d}</li>)}</ul>
        </div>
      ) : null}
      {resources.length ? (
        <div>
          <div className="text-sm font-semibold text-text-strong">پیوست‌های کوچ</div>
          <ul className="mt-2 space-y-1.5">{resources.map((f) => <FileChip key={f.id} f={f} href={fileHref(f.id)} />)}</ul>
        </div>
      ) : null}
    </div>
  );
}

/** Every submission, newest first, with the coach's review (Company spec §13.4 C). */
export function SubmissionHistory({ list, fileHref, children }: { list: TaskSubmissionView[]; fileHref: (id: string) => string; children?: (s: TaskSubmissionView) => React.ReactNode }) {
  if (!list.length) return <p className="px-5 py-6 text-sm text-muted">هنوز کاری ارسال نشده است.</p>;
  return (
    <ol className="divide-y divide-border">
      {list.map((s) => (
        <li key={s.id} className="px-5 py-4" aria-label={`ارسال ${n(s.number)}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-semibold text-text-strong">ارسال {n(s.number)}</div>
            <div className="text-[13px] text-muted">{[s.submittedBy?.fullName, dayTime(s.submittedAt)].filter(Boolean).join(' · ')}</div>
          </div>
          <p className="mt-2 whitespace-pre-line break-words text-[14.5px] leading-7 text-text">{s.note}</p>
          {s.files.length ? <ul className="mt-2 space-y-1.5">{s.files.map((f) => <FileChip key={f.id} f={f} href={fileHref(f.id)} />)}</ul> : null}
          {s.review ? (
            <div className={cn('mt-3 rounded-control px-4 py-3', s.review.verdict === 'accepted' ? 'bg-success-soft' : 'bg-warning-soft')}>
              <div className={cn('text-[13.5px] font-semibold', s.review.verdict === 'accepted' ? 'text-success' : 'text-warning')}>
                {TASK_VERDICT_LABELS[s.review.verdict]}
                <span className="font-normal text-muted"> · {[s.review.by?.fullName, dayTime(s.review.at)].filter(Boolean).join(' · ')}</span>
              </div>
              {s.review.feedback ? <p className="mt-1 whitespace-pre-line break-words text-[14.5px] leading-7 text-text">{s.review.feedback}</p> : null}
            </div>
          ) : children ? (
            children(s)
          ) : null}
        </li>
      ))}
    </ol>
  );
}

const FILTERS: { key: string; label: string; match: (s: TaskStatus) => boolean }[] = [
  { key: 'todo', label: 'در جریان', match: (s) => s === 'open' || s === 'revision' || s === 'submitted' },
  { key: 'done', label: 'انجام‌شده', match: (s) => s === 'done' },
  { key: 'cancelled', label: 'لغوشده', match: (s) => s === 'cancelled' },
  { key: 'all', label: 'همه', match: () => true },
];

/** Tasks as a list with status filters; rows link to the task (company or coach). */
export function TaskList({ tasks, href, staff, youId, empty }: { tasks: TaskRow[]; href: (id: string) => string; staff?: boolean; youId?: string; empty: { title: string; text: string } }) {
  const [filter, setFilter] = useState('todo');
  const [mine, setMine] = useState(false);
  const f = FILTERS.find((x) => x.key === filter)!;
  const shown = tasks.filter((t) => f.match(t.status) && (!mine || t.assignee?.id === youId));
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3" role="group" aria-label="فیلتر وظایف">
        {FILTERS.map((x) => {
          const count = tasks.filter((t) => x.match(t.status)).length;
          return (
            <button key={x.key} type="button" aria-pressed={filter === x.key} onClick={() => setFilter(x.key)} className={cn('inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[14px] transition-colors', filter === x.key ? 'border-primary bg-primary-soft font-semibold text-text-strong' : 'border-border text-muted hover:text-text')}>
              {x.label} <span className="tabular text-[12.5px]">{n(count)}</span>
            </button>
          );
        })}
        {youId ? (
          <label className="mr-auto inline-flex items-center gap-2 text-[14px] text-text">
            <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} className="size-4 accent-[var(--color-primary)]" /> فقط وظایف من
          </label>
        ) : null}
      </div>
      {shown.length ? (
        <ul className="divide-y divide-border">
          {shown.map((t) => (
            <li key={t.id}>
              <Link href={href(t.id)} className="flex items-center gap-4 px-5 py-4 hover:bg-surface-2/60">
                <span className={cn('grid size-10 shrink-0 place-items-center rounded-[12px]', t.status === 'done' ? 'bg-success-soft text-success' : t.status === 'revision' ? 'bg-warning-soft text-warning' : 'bg-surface-2 text-muted')}>
                  <ListChecks className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn('font-semibold', t.status === 'cancelled' ? 'text-muted line-through decoration-1' : 'text-text-strong')}>{t.title}</span>
                    <TaskStatusBadge status={t.status} staff={staff} />
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                    <DueText dueOn={t.dueOn} overdue={t.overdue} />
                    <PriorityText p={t.priority} />
                    <span className="inline-flex items-center gap-1 text-muted"><UserRound className="size-3.5" aria-hidden /> {t.assignee ? t.assignee.fullName : 'کل شرکت'}</span>
                    <span className="text-muted">{TASK_SOURCE_LABELS[t.source]}</span>
                    {t.submissions ? <span className="text-muted">{n(t.submissions)} ارسال</span> : null}
                  </div>
                </div>
                <ChevronLeft className="size-5 shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center px-6 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-[14px] bg-primary-soft text-link"><ListChecks className="size-6" aria-hidden /></span>
          <div className="mt-4 font-semibold text-text-strong">{tasks.length ? 'وظیفه‌ای در این دسته نیست' : empty.title}</div>
          <p className="mt-1 max-w-md text-sm leading-7 text-muted">{tasks.length ? 'دسته‌ی دیگری را انتخاب کنید.' : empty.text}</p>
        </div>
      )}
    </div>
  );
}
