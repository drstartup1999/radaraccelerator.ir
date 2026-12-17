'use client';

import {
  ADMISSION_OUTCOME_LABELS,
  ADMISSION_STAGE_KINDS,
  ADMISSION_STAGE_LABELS,
  FORM_PURPOSE_LABELS,
  REQUIRED_STAGES,
  STAGE_EVALUATOR_LABELS,
  STAGE_EVALUATOR_ROLES,
  STAGE_FORM_PURPOSE,
  UNSCORED_STAGES,
  admissionMissing,
  admissionSetupSchema,
  thresholdProblems,
  toAsciiDigits,
  type AdminProgramDetail,
  type AdmissionSetupView,
  type AdmissionStageInput,
  type AdmissionStageKind,
  type StageEvaluatorRole,
  type StageFormRef,
} from '@radar/contracts';
import { Alert, Badge, Button, Field, Input, Select, Switch, cn } from '@radar/ui';
import { CircleAlert, ExternalLink, RefreshCw, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, type ClientApiError } from '@/lib/client-api';
import { formatNumber, toPersianDigits } from '@/lib/format';
import { setupHref } from './bits';
import { StepCard, StepFooter, useWizard } from './wizard';

type Errors = Record<string, string | undefined>;
const TEMPLATES = '/admin/reports/templates';
const ONE: Record<StageEvaluatorRole, string> = { coach: 'کوچ', mentor: 'منتور', evaluator: 'ارزیاب', council: 'عضو شورای راهبردی' };

const toInput = (s: AdmissionSetupView['stages'][number]): AdmissionStageInput => ({
  kind: s.kind,
  enabled: s.enabled,
  formVersionId: s.formVersionId,
  evaluatorRole: s.evaluatorRole,
  passScore: s.passScore,
  acceptScore: s.acceptScore,
  conditionalScore: s.conditionalScore,
});

/** Typed score → number; '' → null; anything else stays as text so the field can show an error. */
const parseScore = (v: string): number | null | string => {
  const t = toAsciiDigits(v).replace('٫', '.').trim();
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : v;
};
const scoreText = (n: number | null) => (n === null ? '' : toPersianDigits(String(n)));

/**
 * Admission stages (Admin spec §4.3 B), as a step of the program builder: which stages this program
 * uses (in the established order), the published form each one uses, who does it and the thresholds.
 */
export function AdmissionStep({ program, setup }: { program: AdminProgramDetail; setup: AdmissionSetupView }) {
  const { register } = useWizard();
  const router = useRouter();
  const initial = useMemo(() => setup.stages.map(toInput), [setup]);
  const [stages, setStages] = useState<AdmissionStageInput[]>(initial);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(stages) !== JSON.stringify(initial) || Object.keys(texts).length > 0;

  // What each chosen version looks like: the ones already used, plus the latest of every template.
  const refs = useMemo(() => {
    const m = new Map<string, Pick<StageFormRef, 'scale' | 'criteria' | 'templateName' | 'number'>>();
    for (const c of setup.choices) m.set(c.latest.versionId, { scale: c.latest.scale, criteria: c.latest.criteria, templateName: c.name, number: c.latest.number });
    for (const s of setup.stages) if (s.form) m.set(s.form.versionId, s.form);
    return m;
  }, [setup]);

  const update = (kind: AdmissionStageKind, patch: Partial<AdmissionStageInput>) => setStages((list) => list.map((s) => (s.kind === kind ? { ...s, ...patch } : s)));

  function setScore(kind: AdmissionStageKind, key: 'passScore' | 'acceptScore' | 'conditionalScore', raw: string) {
    const v = parseScore(raw);
    setTexts((t) => {
      const next = { ...t };
      if (typeof v === 'string') next[`${kind}.${key}`] = raw;
      else delete next[`${kind}.${key}`];
      return next;
    });
    if (typeof v !== 'string') update(kind, { [key]: v });
  }

  function validate(): Errors {
    const e: Errors = {};
    for (const k of Object.keys(texts)) e[k] = 'یک عدد وارد کنید.';
    const parsed = admissionSetupSchema.safeParse({ stages, expectedVersion: setup.version });
    if (!parsed.success) for (const i of parsed.error.issues) {
      const s = stages[i.path[1] as number];
      if (s) e[`${s.kind}.${String(i.path[2] ?? 'enabled')}`] ??= i.message;
    }
    for (const [kind, m] of Object.entries(thresholdProblems(stages, refs))) e[`${kind}.thresholds`] ??= m;
    return e;
  }

  async function save(): Promise<boolean> {
    setError(null);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      setError('چند مورد را باید درست کنید؛ کنار هر مرحله نوشته شده است.');
      return false;
    }
    setBusy(true);
    try {
      await api<AdmissionSetupView>(`/admin/programs/${program.id}/admission`, { method: 'PUT', body: { stages, expectedVersion: setup.version } });
      return true;
    } catch (err) {
      const x = err as ClientApiError;
      if (x.status === 409) setStale(true);
      if (x.fields) setErrors(x.fields);
      setError(x.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    register({ dirty, save });
    return () => register(null);
  });

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    // First visit: saving the defaults records that the stages were looked at (the step shows as done).
    if ((!dirty && setup.version !== '') || (await save())) {
      router.push(setupHref(program.id, 'review'));
      router.refresh();
    }
  }

  const missing = admissionMissing(stages, refs);
  const enabledCount = stages.filter((s) => s.enabled).length;

  return (
    <form onSubmit={submit} noValidate>
      <StepCard
        title="مراحل پذیرش"
        description="ترتیب مراحل همان روند پذیرش رادار است؛ هر برنامه فقط مراحلی را که لازم دارد روشن می‌کند. ارزیابی را کوچ‌ها، منتورها، ارزیاب‌ها و شورا در فضای کاری خودشان انجام می‌دهند."
      >
        <div className="space-y-5">
          {!setup.choices.length ? (
            <Alert tone="info" icon={<CircleAlert aria-hidden />} title="هنوز قالب منتشرشده‌ای نیست">
              فرم هر مرحله از «قالب‌های فرم و ارزیابی» انتخاب می‌شود. مراحل را همین حالا تنظیم کنید و فرم‌ها را بعد اضافه کنید.{' '}
              <Link href={TEMPLATES} target="_blank" className="font-medium text-link hover:underline">رفتن به قالب‌ها</Link>
            </Alert>
          ) : null}

          <ol className="relative" aria-label="مراحل پذیرش">
            {ADMISSION_STAGE_KINDS.map((kind, i) => {
              const s = stages.find((x) => x.kind === kind)!;
              const view = setup.stages.find((x) => x.kind === kind)!;
              return (
                <StageRow
                  key={kind}
                  n={stages.filter((x, j) => x.enabled && j <= i).length}
                  last={i === ADMISSION_STAGE_KINDS.length - 1}
                  stage={s}
                  view={view}
                  setup={setup}
                  refs={refs}
                  texts={texts}
                  errors={errors}
                  update={(patch) => update(kind, patch)}
                  setScore={(key, raw) => setScore(kind, key, raw)}
                  programId={program.id}
                />
              );
            })}
          </ol>

          <div className="rounded-control border border-border bg-surface-2/50 p-4 text-sm">
            <div className="font-semibold text-text-strong">{formatNumber(enabledCount)} مرحله در این برنامه</div>
            {missing.length ? (
              <>
                <p className="mt-1 text-muted">برای انتشار لازم نیست، ولی پیش از دریافت درخواست‌ها باید کامل شود:</p>
                <ul className="mt-2 space-y-1">
                  {missing.map((m) => (
                    <li key={m.message} className="flex items-start gap-2 text-warning">
                      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                      <span className="text-text">{m.message}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mt-1 text-success">همه‌ی مراحل فرم و آستانه دارند.</p>
            )}
          </div>

          {error ? (
            <Alert tone="danger" title={error}>
              {stale ? (
                <Button type="button" size="sm" variant="secondary" className="mt-3" onClick={() => window.location.reload()}>
                  بارگذاری آخرین نسخه
                </Button>
              ) : null}
            </Alert>
          ) : null}
          <StepFooter program={program} step="admission" busy={busy} />
        </div>
      </StepCard>
    </form>
  );
}

function StageRow({
  n,
  last,
  stage: s,
  view,
  setup,
  refs,
  texts,
  errors,
  update,
  setScore,
  programId,
}: {
  n: number;
  last: boolean;
  stage: AdmissionStageInput;
  view: AdmissionSetupView['stages'][number];
  setup: AdmissionSetupView;
  refs: Map<string, Pick<StageFormRef, 'scale' | 'criteria' | 'templateName' | 'number'>>;
  texts: Record<string, string>;
  errors: Errors;
  update: (patch: Partial<AdmissionStageInput>) => void;
  setScore: (key: 'passScore' | 'acceptScore' | 'conditionalScore', raw: string) => void;
  programId: string;
}) {
  const kind = s.kind;
  const meta = ADMISSION_STAGE_LABELS[kind];
  const required = REQUIRED_STAGES.includes(kind);
  const scored = !UNSCORED_STAGES.includes(kind);
  const id = `stage-${kind}`;
  const form = s.formVersionId ? refs.get(s.formVersionId) : undefined;
  const scale = form?.scale;
  const e = (k: string) => errors[`${kind}.${k}`];
  const suggested = setup.choices.filter((c) => c.purpose === STAGE_FORM_PURPOSE[kind]);
  const others = setup.choices.filter((c) => c.purpose !== STAGE_FORM_PURPOSE[kind]);
  // The chosen version may be older than the newest one of its template.
  const ref = view.form && view.form.versionId === s.formVersionId ? view.form : null;
  const newer = ref && ref.latestNumber > ref.number ? ref : null;
  const stillListed = s.formVersionId ? setup.choices.some((c) => c.latest.versionId === s.formVersionId) : true;
  const staffCount = s.evaluatorRole === view.evaluatorRole ? view.staffCount : null;
  const text = (k: 'passScore' | 'acceptScore' | 'conditionalScore') => texts[`${kind}.${k}`] ?? scoreText(s[k]);

  return (
    <li className="relative flex gap-4 pb-5 last:pb-0">
      {!last ? <span className="absolute start-[17px] top-10 bottom-0 w-px bg-border" aria-hidden /> : null}
      <span
        className={cn(
          'tabular relative z-[1] grid size-9 shrink-0 place-items-center rounded-full border text-sm font-semibold',
          s.enabled ? 'border-primary bg-primary text-on-primary' : 'border-border-strong bg-surface text-muted',
        )}
        aria-hidden
      >
        {s.enabled ? formatNumber(n) : '–'}
      </span>
      <div className={cn('min-w-0 flex-1 rounded-card border p-4', s.enabled ? 'border-border bg-surface' : 'border-dashed border-border bg-transparent')}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 id={`${id}-title`} className={cn('font-semibold', s.enabled ? 'text-text-strong' : 'text-muted')}>{meta.label}</h3>
              {required ? <Badge tone="neutral">همیشه</Badge> : null}
            </div>
            <p className="mt-0.5 text-[13px] leading-6 text-muted">{meta.hint}</p>
          </div>
          {required ? null : (
            <Switch label={s.enabled ? 'استفاده می‌شود' : 'استفاده نمی‌شود'} aria-labelledby={`${id}-title`} checked={s.enabled} onChange={(ev) => update({ enabled: ev.target.checked })} />
          )}
        </div>

        {s.enabled ? (
          <div className="mt-4 space-y-4 border-t border-border pt-4">
            <div className={cn('grid grid-cols-[minmax(0,1fr)] gap-4', kind !== 'application' && 'sm:grid-cols-2')}>
              <Field id={`${id}-form`} label="فرم" error={e('formVersionId')}>
                <Select id={`${id}-form`} value={s.formVersionId ?? ''} onChange={(ev) => update({ formVersionId: ev.target.value || null })} aria-invalid={!!e('formVersionId') || undefined}>
                  <option value="">انتخاب نشده</option>
                  {s.formVersionId && !stillListed && form ? (
                    <option value={s.formVersionId}>{`${form.templateName}، نسخه‌ی ${toPersianDigits(String(form.number))}`}</option>
                  ) : null}
                  {suggested.length ? (
                    <optgroup label={`پیشنهادی: ${FORM_PURPOSE_LABELS[STAGE_FORM_PURPOSE[kind]]}`}>
                      {suggested.map((c) => <option key={c.templateId} value={c.latest.versionId}>{`${c.name}، نسخه‌ی ${toPersianDigits(String(c.latest.number))}`}</option>)}
                    </optgroup>
                  ) : null}
                  {others.length ? (
                    <optgroup label="قالب‌های دیگر">
                      {others.map((c) => <option key={c.templateId} value={c.latest.versionId}>{`${c.name}، نسخه‌ی ${toPersianDigits(String(c.latest.number))}`}</option>)}
                    </optgroup>
                  ) : null}
                </Select>
              </Field>
              {kind !== 'application' ? (
                <Field id={`${id}-role`} label="انجام‌دهنده" error={e('evaluatorRole')}>
                  <Select id={`${id}-role`} value={s.evaluatorRole ?? ''} onChange={(ev) => update({ evaluatorRole: (ev.target.value || null) as StageEvaluatorRole | null })}>
                    {STAGE_EVALUATOR_ROLES.map((r) => <option key={r} value={r}>{STAGE_EVALUATOR_LABELS[r]}</option>)}
                  </Select>
                </Field>
              ) : null}
            </div>

            {newer ? (
              <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
                <span>نسخه‌ی تازه‌تری از این قالب منتشر شده است (نسخه‌ی {formatNumber(newer.latestNumber)}).</span>
                <Button type="button" variant="ghost" size="sm" className="text-link" onClick={() => update({ formVersionId: newer.latestVersionId })}>
                  <RefreshCw aria-hidden /> استفاده از نسخه‌ی {formatNumber(newer.latestNumber)}
                </Button>
              </div>
            ) : null}
            {s.formVersionId ? (
              <Link href={`${TEMPLATES}/${ref?.templateId ?? setup.choices.find((c) => c.latest.versionId === s.formVersionId)?.templateId ?? ''}`} target="_blank" className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-medium text-link hover:underline">
                <ExternalLink className="size-3.5" aria-hidden /> دیدن فرم
              </Link>
            ) : null}
            {staffCount === 0 && s.evaluatorRole ? (
              <p className="flex items-start gap-2 text-[13px] text-warning">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span className="text-text">
                  این برنامه هنوز {ONE[s.evaluatorRole]} ندارد.{' '}
                  <Link href={setupHref(programId, 'staff')} className="font-medium text-link hover:underline">افزودن در «کارکنان»</Link>
                </span>
              </p>
            ) : null}

            {kind === 'psychological' ? (
              <p className="rounded-control bg-surface-2/60 px-3 py-2 text-[13px] leading-6 text-muted">نتیجه‌ی این مرحله فقط برای شناخت بیشتر کنار پرونده می‌ماند و در امتیاز یا نتیجه‌ی پذیرش اثری ندارد.</p>
            ) : null}

            {scored && kind !== 'council' ? (
              <Field
                id={`${id}-pass`}
                label="حداقل امتیاز برای رفتن به مرحله‌ی بعد"
                optional
                hint={scale ? `میانگین وزنی، روی مقیاس ${toPersianDigits(String(scale.min))} تا ${toPersianDigits(String(scale.max))}. خالی یعنی همه به مرحله‌ی بعد می‌روند.` : 'اول فرم را انتخاب کنید.'}
                error={texts[`${kind}.passScore`] ? 'یک عدد وارد کنید.' : e('thresholds') ?? e('passScore')}
              >
                <Input id={`${id}-pass`} inputMode="decimal" value={text('passScore')} onChange={(ev) => setScore('passScore', ev.target.value)} className="max-w-40" disabled={!scale && s.passScore === null} />
              </Field>
            ) : null}

            {kind === 'council' ? (
              <CouncilThresholds id={id} stage={s} scale={scale} text={text} setScore={setScore} error={e('thresholds') ?? e('conditionalScore') ?? e('acceptScore')} texts={texts} />
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  );
}

/** Two thresholds and a bar showing which scores end in which outcome. */
function CouncilThresholds({
  id,
  stage: s,
  scale,
  text,
  setScore,
  error,
  texts,
}: {
  id: string;
  stage: AdmissionStageInput;
  scale: { min: number; max: number } | undefined;
  text: (k: 'passScore' | 'acceptScore' | 'conditionalScore') => string;
  setScore: (key: 'passScore' | 'acceptScore' | 'conditionalScore', raw: string) => void;
  error?: string;
  texts: Record<string, string>;
}) {
  const typed = texts['council.acceptScore'] || texts['council.conditionalScore'];
  const pct = (v: number) => (scale ? ((v - scale.min) / (scale.max - scale.min)) * 100 : 0);
  const okBar = scale && s.acceptScore !== null && s.conditionalScore !== null && s.conditionalScore <= s.acceptScore && s.conditionalScore >= scale.min && s.acceptScore <= scale.max;
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium text-text-strong">نتیجه‌ی پذیرش</legend>
      <p className="text-[13px] leading-6 text-muted">
        اعضای شورا مستقل امتیاز می‌دهند و میانگین آن‌ها با این دو آستانه نتیجه را تعیین می‌کند؛ رأی‌گیری دستی نیست.
        {scale ? ` مقیاس فرم: ${toPersianDigits(String(scale.min))} تا ${toPersianDigits(String(scale.max))}.` : ' اول فرم شورا را انتخاب کنید.'}
      </p>
      <div className="grid grid-cols-2 gap-4 sm:max-w-md">
        <Field id={`${id}-accept`} label={`${ADMISSION_OUTCOME_LABELS.accepted} از`}>
          <Input id={`${id}-accept`} inputMode="decimal" value={text('acceptScore')} onChange={(ev) => setScore('acceptScore', ev.target.value)} disabled={!scale && s.acceptScore === null} aria-invalid={!!error || undefined} />
        </Field>
        <Field id={`${id}-conditional`} label={`${ADMISSION_OUTCOME_LABELS.conditional} از`}>
          <Input id={`${id}-conditional`} inputMode="decimal" value={text('conditionalScore')} onChange={(ev) => setScore('conditionalScore', ev.target.value)} disabled={!scale && s.conditionalScore === null} aria-invalid={!!error || undefined} />
        </Field>
      </div>
      {typed || error ? <p className="text-[13px] text-danger">{typed ? 'یک عدد وارد کنید.' : error}</p> : null}
      {okBar ? (
        <div aria-hidden>
          <div className="flex h-2.5 overflow-hidden rounded-full">
            <span className="bg-danger/70" style={{ width: `${pct(s.conditionalScore!)}%` }} />
            <span className="ms-0.5 bg-accent" style={{ width: `${pct(s.acceptScore!) - pct(s.conditionalScore!)}%` }} />
            <span className="ms-0.5 flex-1 bg-success" />
          </div>
          <div className="mt-1.5 flex justify-between gap-2 text-xs text-muted">
            <span>{`${ADMISSION_OUTCOME_LABELS.rejected}: کمتر از ${toPersianDigits(String(s.conditionalScore))}`}</span>
            <span>{`${ADMISSION_OUTCOME_LABELS.conditional}: ${toPersianDigits(String(s.conditionalScore))} تا کمتر از ${toPersianDigits(String(s.acceptScore))}`}</span>
            <span>{`${ADMISSION_OUTCOME_LABELS.accepted}: ${toPersianDigits(String(s.acceptScore))} به بالا`}</span>
          </div>
        </div>
      ) : null}
    </fieldset>
  );
}

