'use client';

import { DEFAULT_UPLOAD_MB, FILE_KIND_EXTENSIONS, FILE_KIND_LABELS, toAsciiDigits, weightedScore, type AnswerValue, type Answers, type FileMeta, type FormDefinition, type FormField } from '@radar/contracts';
import { Checkbox, cn, describedBy, Field, Input, Radio, Textarea } from '@radar/ui';
import { FileText, Image as ImageIcon, LoaderCircle, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { JalaliDateField } from '@/components/admin/programs/jalali-date-field';
import { formatBytes, formatNumber, toPersianDigits } from '@/lib/format';

/** What file questions need from the page: known files, and how to upload and open them. */
export interface FileSupport {
  meta: Record<string, FileMeta>;
  upload?: (fieldId: string, file: File) => Promise<FileMeta>;
  href?: (id: string) => string;
}

/**
 * Renders a form version for filling in. Shared by the builder's preview and, later, by every place that
 * collects answers (applications, evaluations, reports), so a form looks and validates the same everywhere.
 */
export function FormRenderer({
  definition,
  answers,
  onChange,
  errors = {},
  disabled,
  idPrefix = 'f',
  startAt = 0,
  files,
}: {
  definition: FormDefinition;
  answers: Answers;
  onChange: (id: string, value: AnswerValue) => void;
  errors?: Record<string, string>;
  disabled?: boolean;
  idPrefix?: string;
  /** Questions already numbered before this part of the form (multi-step forms). */
  startAt?: number;
  files?: FileSupport;
}) {
  let n = startAt;
  return (
    <div className="space-y-8">
      {definition.sections.map((s) => (
        <section key={s.id} aria-labelledby={`${idPrefix}-${s.id}`} className="space-y-5">
          <div className="border-b border-border pb-3">
            <h3 id={`${idPrefix}-${s.id}`} className="text-lg font-semibold text-text-strong">{s.title}</h3>
            {s.description ? <p className="mt-1 text-[14.5px] leading-7 text-muted">{s.description}</p> : null}
          </div>
          {s.fields.map((f) => {
            n += 1;
            return <FieldInput key={f.id} n={n} field={f} definition={definition} value={answers[f.id] ?? null} error={errors[f.id]} onChange={(v) => onChange(f.id, v)} disabled={disabled} idPrefix={idPrefix} files={files} />;
          })}
        </section>
      ))}
    </div>
  );
}

function FieldInput({
  n,
  field: f,
  definition,
  value,
  error,
  onChange,
  disabled,
  idPrefix,
  files,
}: {
  n: number;
  field: FormField;
  definition: FormDefinition;
  value: AnswerValue;
  error?: string;
  onChange: (v: AnswerValue) => void;
  disabled?: boolean;
  idPrefix: string;
  files?: FileSupport;
}) {
  const id = `${idPrefix}-${f.id}`;
  const label = `${toPersianDigits(String(n))}. ${f.label}`;
  const hint = f.help ?? (f.type === 'score' ? scoreHint(f, definition) : undefined);
  const aria = { 'aria-invalid': !!error || undefined, 'aria-describedby': describedBy(id, { hint, error }) };

  if (f.type === 'file') {
    return (
      <fieldset aria-describedby={aria['aria-describedby']} aria-invalid={aria['aria-invalid']} className="space-y-1.5">
        <legend className="mb-1.5 flex items-center gap-1 text-sm font-medium text-text-strong">
          {label}
          {f.required ? <span className="text-danger" aria-hidden>*</span> : <span className="font-normal text-muted">(اختیاری)</span>}
        </legend>
        <FileInput id={id} field={f} value={Array.isArray(value) ? value : []} onChange={onChange} disabled={disabled} files={files} />
        {error ? <p id={`${id}-error`} className="text-[13px] text-danger">{error}</p> : hint ? <p id={`${id}-hint`} className="text-[13px] text-muted">{hint}</p> : null}
      </fieldset>
    );
  }

  if (f.type === 'single_choice' || f.type === 'multi_choice' || f.type === 'yes_no' || f.type === 'score') {
    return (
      <fieldset aria-describedby={aria['aria-describedby']} aria-invalid={aria['aria-invalid']} className="space-y-1.5">
        <legend className="mb-1.5 flex items-center gap-1 text-sm font-medium text-text-strong">
          {label}
          {f.required ? <span className="text-danger" aria-hidden>*</span> : <span className="font-normal text-muted">(اختیاری)</span>}
        </legend>
        {f.type === 'single_choice' ? (
          <div className="flex flex-col">
            {f.options?.map((o) => (
              <Radio key={o.id} name={id} label={o.label} checked={value === o.id} onChange={() => onChange(o.id)} disabled={disabled} />
            ))}
          </div>
        ) : f.type === 'multi_choice' ? (
          <div className="flex flex-col">
            {f.options?.map((o) => {
              const list = Array.isArray(value) ? value : [];
              return (
                <Checkbox
                  key={o.id}
                  label={o.label}
                  checked={list.includes(o.id)}
                  onChange={(e) => onChange(e.target.checked ? [...list, o.id] : list.filter((x) => x !== o.id))}
                  disabled={disabled}
                />
              );
            })}
          </div>
        ) : f.type === 'yes_no' ? (
          <div className="flex gap-6">
            <Radio name={id} label="بله" checked={value === true} onChange={() => onChange(true)} disabled={disabled} />
            <Radio name={id} label="خیر" checked={value === false} onChange={() => onChange(false)} disabled={disabled} />
          </div>
        ) : (
          <ScoreScale id={id} label={f.label} min={definition.scoring.min} max={definition.scoring.max} value={typeof value === 'number' ? value : null} onChange={onChange} disabled={disabled} />
        )}
        {error ? <p id={`${id}-error`} className="text-[13px] text-danger">{error}</p> : hint ? <p id={`${id}-hint`} className="text-[13px] text-muted">{hint}</p> : null}
      </fieldset>
    );
  }

  return (
    <Field id={id} label={label} hint={hint} error={error} required={f.required} optional={!f.required}>
      {f.type === 'long_text' ? (
        <Textarea id={id} value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value)} disabled={disabled} {...aria} />
      ) : f.type === 'date' ? (
        <JalaliDateField id={id} label={f.label} value={typeof value === 'string' ? value : ''} onChange={(v) => onChange(v || null)} invalid={!!error} describedBy={aria['aria-describedby']} />
      ) : f.type === 'number' ? (
        <NumberInput id={id} value={typeof value === 'number' ? value : null} onChange={onChange} disabled={disabled} aria={aria} />
      ) : (
        <Input
          id={id}
          type={f.type === 'email' ? 'email' : 'text'}
          dir={f.type === 'email' ? 'ltr' : undefined}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className={f.type === 'email' ? 'text-start' : undefined}
          {...aria}
        />
      )}
    </Field>
  );
}

const scoreHint = (f: FormField, d: FormDefinition) =>
  `${toPersianDigits(String(d.scoring.min))} یعنی ضعیف و ${toPersianDigits(String(d.scoring.max))} یعنی عالی${f.weight && f.weight !== 1 ? `، وزن ${formatNumber(f.weight)}` : ''}`;

/** Accepts Persian or Latin digits; keeps what was typed until it is a number. */
function NumberInput({ id, value, onChange, disabled, aria }: { id: string; value: number | null; onChange: (v: AnswerValue) => void; disabled?: boolean; aria: Record<string, unknown> }) {
  const [text, setText] = useState(value === null ? '' : toPersianDigits(String(value)));
  return (
    <Input
      id={id}
      inputMode="decimal"
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const raw = toAsciiDigits(e.target.value).replace(/[,٬\s]/g, '').replace('٫', '.');
        if (raw === '') onChange(null);
        else onChange(Number.isFinite(Number(raw)) ? Number(raw) : raw);
      }}
      disabled={disabled}
      className="max-w-48"
      {...aria}
    />
  );
}

/** A row of score buttons for short scales; a number box when the scale is long. */
function ScoreScale({ id, label, min, max, value, onChange, disabled }: { id: string; label: string; min: number; max: number; value: number | null; onChange: (v: AnswerValue) => void; disabled?: boolean }) {
  if (max - min > 10) {
    return (
      <div className="flex items-center gap-3">
        <NumberInput id={id} value={value} onChange={onChange} disabled={disabled} aria={{}} />
        <span className="text-sm text-muted">از {formatNumber(max)}</span>
      </div>
    );
  }
  const values = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {values.map((v) => {
        const on = value === v;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`امتیاز ${toPersianDigits(String(v))}`}
            disabled={disabled}
            onClick={() => onChange(on ? null : v)}
            className={cn(
              'tabular grid size-11 place-items-center rounded-control border text-[15px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[color-mix(in_oklab,var(--color-focus)_25%,transparent)] disabled:cursor-not-allowed disabled:opacity-60',
              on ? 'border-primary bg-primary text-on-primary' : 'border-border-strong bg-surface text-text hover:bg-surface-2',
            )}
          >
            {toPersianDigits(String(v))}
          </button>
        );
      })}
    </div>
  );
}

/** Live weighted score of the answered criteria. */
export function ScoreSummary({ definition, answers, className }: { definition: FormDefinition; answers: Answers; className?: string }) {
  const s = weightedScore(definition, answers);
  if (!s.total) return null;
  const pct = s.score === null ? 0 : ((s.score - definition.scoring.min) / (definition.scoring.max - definition.scoring.min)) * 100;
  return (
    <div className={cn('rounded-card border border-border bg-surface p-4', className)}>
      <div className="text-xs text-muted">امتیاز وزنی</div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className="tabular text-[28px] font-bold leading-none text-text-strong">{s.score === null ? '—' : formatNumber(s.score)}</span>
        <span className="text-sm text-muted">از {formatNumber(definition.scoring.max)}</span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
        <div className="h-full rounded-full bg-primary transition-[width] duration-200" style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
      </div>
      <div className="mt-2 text-xs text-muted">{formatNumber(s.answered)} از {formatNumber(s.total)} معیار امتیاز گرفته است</div>
    </div>
  );
}

/** Attached files plus a drop zone. Files upload one by one as soon as they are chosen; the answer holds their ids. */
function FileInput({ id, field: f, value, onChange, disabled, files }: { id: string; field: FormField; value: string[]; onChange: (v: AnswerValue) => void; disabled?: boolean; files?: FileSupport }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const kinds = f.fileKinds ?? ['pdf'];
  const maxFiles = f.maxFiles ?? 1;
  const maxMb = f.maxSizeMb ?? DEFAULT_UPLOAD_MB;
  const canUpload = !disabled && !!files?.upload;
  const room = maxFiles - value.length - busy.length;
  const rules = `${kinds.map((k) => FILE_KIND_LABELS[k].split(' ')[0]).join('، ')} · هر فایل تا ${toPersianDigits(String(maxMb))} مگابایت${maxFiles > 1 ? ` · تا ${toPersianDigits(String(maxFiles))} فایل` : ''}`;

  const add = async (list: FileList | File[]) => {
    setProblem(null);
    let current = [...value];
    for (const file of Array.from(list).slice(0, Math.max(0, room))) {
      if (file.size > maxMb * 1024 * 1024) {
        setProblem(`«${file.name}» بیشتر از ${toPersianDigits(String(maxMb))} مگابایت است.`);
        continue;
      }
      setBusy((b) => [...b, file.name]);
      try {
        const meta = await files!.upload!(f.id, file);
        current = [...current, meta.id];
        onChange(current);
      } catch (e) {
        setProblem((e as { message?: string }).message ?? 'بارگذاری انجام نشد.');
      } finally {
        setBusy((b) => b.filter((x) => x !== file.name));
      }
    }
    if (Array.from(list).length > room) setProblem(`حداکثر ${toPersianDigits(String(maxFiles))} فایل.`);
  };

  return (
    <div className="space-y-2">
      {value.length || busy.length ? (
        <ul className="space-y-2">
          {value.map((fid) => {
            const m = files?.meta[fid];
            const Icon = m?.kind === 'image' ? ImageIcon : FileText;
            const href = files?.href?.(fid);
            return (
              <li key={fid} className="flex items-center gap-3 rounded-control border border-border bg-surface px-3 py-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-primary-soft text-link"><Icon className="size-4.5" aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  {href ? (
                    <a href={href} className="block truncate text-[14.5px] font-medium text-text-strong hover:underline" dir="auto">{m?.name ?? 'فایل'}</a>
                  ) : (
                    <span className="block truncate text-[14.5px] font-medium text-text-strong" dir="auto">{m?.name ?? 'فایل'}</span>
                  )}
                  {m ? <span className="block text-xs text-muted">{formatBytes(m.size)}</span> : null}
                </span>
                {!disabled ? (
                  <button type="button" onClick={() => onChange(value.filter((x) => x !== fid))} aria-label={`برداشتن ${m?.name ?? 'فایل'}`} className="grid size-10 place-items-center rounded-control text-muted hover:bg-surface-2 hover:text-danger">
                    <X className="size-4" aria-hidden />
                  </button>
                ) : null}
              </li>
            );
          })}
          {busy.map((name) => (
            <li key={`busy-${name}`} className="flex items-center gap-3 rounded-control border border-dashed border-border-strong px-3 py-2.5 text-[14.5px] text-muted" role="status">
              <LoaderCircle className="size-4 animate-spin" aria-hidden />
              <span className="min-w-0 flex-1 truncate" dir="auto">{name}</span>
              <span className="text-xs">در حال بارگذاری…</span>
            </li>
          ))}
        </ul>
      ) : null}
      {room > 0 ? (
        <div
          onDragOver={(e) => {
            if (!canUpload) return;
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            if (!canUpload) return;
            e.preventDefault();
            setOver(false);
            void add(e.dataTransfer.files);
          }}
          className={cn(
            'flex flex-col items-center gap-2 rounded-card border-2 border-dashed px-4 py-6 text-center transition-colors sm:flex-row sm:text-start',
            over ? 'border-primary bg-primary-soft' : 'border-border-strong',
            !canUpload && 'opacity-70',
          )}
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-2 text-muted"><Upload className="size-5" aria-hidden /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14.5px] text-text-strong">{canUpload ? 'فایل را این‌جا رها کنید یا انتخاب کنید' : disabled ? 'بارگذاری بسته است' : 'در پیش‌نمایش فایلی بارگذاری نمی‌شود'}</span>
            <span className="block text-xs text-muted">{rules}</span>
          </span>
          <input
            ref={input}
            id={id}
            type="file"
            className="sr-only"
            accept={kinds.flatMap((k) => FILE_KIND_EXTENSIONS[k]).join(',')}
            multiple={room > 1}
            disabled={!canUpload}
            onChange={(e) => {
              if (e.target.files?.length) void add(e.target.files);
              e.target.value = '';
            }}
          />
          <label
            htmlFor={id}
            aria-disabled={!canUpload || undefined}
            className={cn(
              'inline-flex h-10 shrink-0 cursor-pointer items-center rounded-control border border-border-strong bg-surface px-4 text-sm font-medium text-text hover:bg-surface-2',
              !canUpload && 'pointer-events-none',
            )}
          >
            انتخاب فایل
          </label>
        </div>
      ) : null}
      {problem ? <p className="text-[13px] text-danger" role="alert">{problem}</p> : null}
    </div>
  );
}
