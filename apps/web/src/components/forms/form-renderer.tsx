'use client';

import { toAsciiDigits, weightedScore, type AnswerValue, type Answers, type FormDefinition, type FormField } from '@radar/contracts';
import { Checkbox, cn, describedBy, Field, Input, Radio, Textarea } from '@radar/ui';
import { useState } from 'react';
import { JalaliDateField } from '@/components/admin/programs/jalali-date-field';
import { formatNumber, toPersianDigits } from '@/lib/format';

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
}: {
  definition: FormDefinition;
  answers: Answers;
  onChange: (id: string, value: AnswerValue) => void;
  errors?: Record<string, string>;
  disabled?: boolean;
  idPrefix?: string;
  /** Questions already numbered before this part of the form (multi-step forms). */
  startAt?: number;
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
            return <FieldInput key={f.id} n={n} field={f} definition={definition} value={answers[f.id] ?? null} error={errors[f.id]} onChange={(v) => onChange(f.id, v)} disabled={disabled} idPrefix={idPrefix} />;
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
}: {
  n: number;
  field: FormField;
  definition: FormDefinition;
  value: AnswerValue;
  error?: string;
  onChange: (v: AnswerValue) => void;
  disabled?: boolean;
  idPrefix: string;
}) {
  const id = `${idPrefix}-${f.id}`;
  const label = `${toPersianDigits(String(n))}. ${f.label}`;
  const hint = f.help ?? (f.type === 'score' ? scoreHint(f, definition) : undefined);
  const aria = { 'aria-invalid': !!error || undefined, 'aria-describedby': describedBy(id, { hint, error }) };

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
