'use client';

import { COMPANY_DOC_MAX_MB, COMPANY_OUTCOME_TITLES, CONDITION_MAX_FILES, CONDITION_STATUS_LABELS, type CompanyDecision, type ConditionStatus, type ConditionView, type FileMeta } from '@radar/contracts';
import { Alert, Badge, Button, Card, cn, Field, Textarea } from '@radar/ui';
import { CircleCheck, FileText, Flag, Heart, Paperclip, PartyPopper, Send, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { api, apiUpload, type ClientApiError } from '@/lib/client-api';
import { formatBytes, formatJalaliDate, toPersianDigits } from '@/lib/format';

const day = (iso: string) => formatJalaliDate(new Date(iso), { day: 'numeric', month: 'long', year: 'numeric' });
const n = (v: number) => toPersianDigits(String(v));
const TONE: Record<ConditionStatus, 'neutral' | 'primary' | 'warning' | 'success'> = { pending: 'neutral', submitted: 'primary', needs_changes: 'warning', met: 'success' };
const fileHref = (id: string) => `/api/workspace/company/files/${id}`;

function FileChip({ f, onRemove }: { f: FileMeta; onRemove?: () => void }) {
  return (
    <li className="flex items-center gap-2 rounded-control border border-border bg-surface px-3 py-2 text-[14px]">
      <FileText className="size-4 shrink-0 text-muted" aria-hidden />
      <a href={fileHref(f.id)} className="min-w-0 flex-1 truncate text-link hover:underline">{f.name}</a>
      <span className="shrink-0 text-[12.5px] tabular text-muted">{formatBytes(f.size)}</span>
      {onRemove ? (
        <button type="button" onClick={onRemove} className="grid size-8 place-items-center rounded-control text-muted hover:bg-surface-2 hover:text-text" aria-label={`برداشتن ${f.name}`}>
          <X className="size-4" aria-hidden />
        </button>
      ) : null}
    </li>
  );
}

/** One condition: what is asked, its status, and the company's evidence form while it is open (Company spec §13.2 D). */
function Condition({ c, index, editable }: { c: ConditionView; index: number; editable: boolean }) {
  const router = useRouter();
  const open = editable && (c.status === 'pending' || c.status === 'needs_changes');
  const [response, setResponse] = useState(c.status === 'needs_changes' ? (c.response ?? '') : '');
  const [files, setFiles] = useState<FileMeta[]>(c.status === 'needs_changes' ? c.files : []);
  const [busy, setBusy] = useState<'upload' | 'send' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const input = useRef<HTMLInputElement>(null);

  async function upload(list: FileList | null) {
    if (!list?.length) return;
    setError(null);
    for (const file of Array.from(list).slice(0, CONDITION_MAX_FILES - files.length)) {
      if (file.size > COMPANY_DOC_MAX_MB * 1024 * 1024) {
        setError(`حجم «${file.name}» بیشتر از ${n(COMPANY_DOC_MAX_MB)} مگابایت است.`);
        continue;
      }
      setBusy('upload');
      try {
        const meta = await apiUpload<FileMeta>(`/workspace/company/conditions/${c.id}/files?name=${encodeURIComponent(file.name)}`, file);
        setFiles((fs) => [...fs, meta]);
      } catch (e) {
        setError((e as ClientApiError).message);
      } finally {
        setBusy(null);
      }
    }
    if (input.current) input.current.value = '';
  }

  async function send() {
    setBusy('send');
    setError(null);
    setFieldError(undefined);
    try {
      await api(`/workspace/company/conditions/${c.id}`, { method: 'POST', body: { response, fileIds: files.map((f) => f.id) } });
      router.refresh();
    } catch (e) {
      const err = e as ClientApiError;
      setError(err.message);
      setFieldError(err.fields?.response);
    } finally {
      setBusy(null);
    }
  }

  return (
    <li className="px-5 py-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <h3 className="font-semibold text-text-strong">{n(index + 1)}. {c.title}</h3>
          <p className="mt-1 whitespace-pre-line text-[14.5px] leading-7 text-text">{c.description}</p>
          {c.evidence ? <p className="mt-1 text-[13.5px] text-muted">مدرک لازم: {c.evidence}</p> : null}
        </div>
        <Badge tone={TONE[c.status]} dot className="shrink-0 self-start whitespace-nowrap">{CONDITION_STATUS_LABELS[c.status]}</Badge>
      </div>

      {c.status === 'needs_changes' && c.feedback ? (
        <Alert tone="warning" title="درخواست اصلاح از کوچ برنامه" className="mt-3">{c.feedback}</Alert>
      ) : null}

      {!open && c.response ? (
        <div className="mt-3 rounded-control bg-surface-2 px-4 py-3">
          <div className="text-[13px] text-muted">ارسال شما{c.submittedAt ? ` · ${day(c.submittedAt)}` : ''}{c.submittedBy ? ` · ${c.submittedBy.fullName}` : ''}</div>
          <p className="mt-1 whitespace-pre-line break-words text-[14.5px] leading-7 text-text">{c.response}</p>
          {c.files.length ? <ul className="mt-2 space-y-1.5">{c.files.map((f) => <FileChip key={f.id} f={f} />)}</ul> : null}
          {c.status === 'met' && c.feedback ? <p className="mt-2 text-[13.5px] text-success">{c.feedback}</p> : null}
        </div>
      ) : null}

      {open ? (
        <div className="mt-4 space-y-3">
          {error ? <Alert tone="danger" title="ارسال نشد">{error}</Alert> : null}
          <Field id={`cond-${c.id}`} label="توضیح شما" hint="بنویسید این شرط را چطور انجام داده‌اید." error={fieldError} required>
            <Textarea id={`cond-${c.id}`} value={response} onChange={(e) => setResponse(e.target.value)} rows={3} maxLength={3000} aria-invalid={!!fieldError || undefined} />
          </Field>
          <div>
            <div className="text-sm font-medium text-text-strong">مدارک <span className="font-normal text-muted">(اختیاری، تا {n(CONDITION_MAX_FILES)} فایل · PDF، تصویر، Word، Excel)</span></div>
            {files.length ? <ul className="mt-2 space-y-1.5">{files.map((f) => <FileChip key={f.id} f={f} onRemove={() => setFiles((fs) => fs.filter((x) => x.id !== f.id))} />)}</ul> : null}
            {files.length < CONDITION_MAX_FILES ? (
              <>
                <input ref={input} type="file" multiple className="sr-only" id={`cond-${c.id}-files`} onChange={(e) => upload(e.target.files)} accept=".pdf,.jpg,.jpeg,.png,.webp,.docx,.xlsx,.pptx" />
                <Button variant="secondary" size="sm" className="mt-2" onClick={() => input.current?.click()} loading={busy === 'upload'}>
                  <Paperclip className="size-4" aria-hidden /> پیوست فایل
                </Button>
              </>
            ) : null}
          </div>
          <div className="flex justify-end">
            <Button onClick={send} loading={busy === 'send'} disabled={busy === 'upload' || response.trim().length < 10}>
              <Send className="size-4" aria-hidden /> ارسال برای کوچ
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

const ICON = { accepted: PartyPopper, conditional: Flag, rejected: Heart } as const;
const ICON_CLASS = { accepted: 'bg-success-soft text-success', conditional: 'bg-warning-soft text-warning', rejected: 'bg-surface-2 text-muted' } as const;

/** The announced admission decision (P-41): outcome, the program's message and, for a conditional admission, the conditions. */
export function DecisionCard({ d, editable = true, compact = false, href }: { d: CompanyDecision; editable?: boolean; compact?: boolean; href?: string }) {
  const Icon = ICON[d.outcome];
  const met = d.conditions.filter((c) => c.status === 'met').length;
  return (
    <Card className="min-w-0 overflow-hidden" id="decision">
      <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-start md:p-7">
        <span className={cn('flex size-12 shrink-0 items-center justify-center rounded-[14px]', ICON_CLASS[d.outcome])}><Icon className="size-6" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <div className="text-sm text-muted">نتیجه‌ی پذیرش «{d.programTitle}» · {day(d.announcedAt)}</div>
          <h2 className="mt-1 text-xl font-bold">{d.conditionsMetAt ? 'شرط‌ها تأیید شد؛ به برنامه خوش آمدید' : COMPANY_OUTCOME_TITLES[d.outcome]}</h2>
          <p className={cn('mt-2 whitespace-pre-line text-[15px] leading-8 text-text', compact && 'line-clamp-3')}>{d.message}</p>
          {compact && href ? <a href={href} className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-link hover:underline">{d.outcome === 'conditional' && !d.conditionsMetAt ? `دیدن و انجام شرط‌ها (${n(met)} از ${n(d.conditions.length)} تأیید شده)` : 'دیدن پیام کامل'}</a> : null}
        </div>
      </div>
      {!compact && d.conditions.length ? (
        <div className="border-t border-border">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
            <div>
              <h2 className="text-lg font-semibold">شرایط پذیرش</h2>
              <p className="mt-0.5 text-sm text-muted">برای هر شرط توضیح و مدرک بفرستید؛ کوچ برنامه بررسی و تأیید می‌کند.</p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-text-strong"><CircleCheck className="size-4 text-success" aria-hidden /> {n(met)} از {n(d.conditions.length)} تأیید شده</span>
          </div>
          <ol className="divide-y divide-border border-t border-border">
            {d.conditions.map((c, i) => <Condition key={c.id} c={c} index={i} editable={editable && !d.conditionsMetAt} />)}
          </ol>
        </div>
      ) : null}
    </Card>
  );
}
