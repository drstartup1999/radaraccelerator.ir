'use client';

import { FINANCE_REPORT_PRESET_LABELS, FINANCE_REPORT_PRESETS, financeReportPreset, tehranYmd, ymdSpan, FINANCE_REPORT_MAX_DAYS, type FinanceReportPreset } from '@radar/contracts';
import { Button, cn, Field, Select } from '@radar/ui';
import { CalendarRange } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';
import { JalaliDateField } from '@/components/admin/programs/jalali-date-field';

/** An extra URL filter shown beside the range (e.g. the finance report's course). */
export interface ReportSelect {
  param: string;
  label: string;
  all: string;
  options: { id: string; title: string }[];
}

/**
 * Range filters of a report (finance, support), kept in the URL so a report can be shared or reopened.
 * Presets are Tehran calendar days ending today; a custom range is entered as Jalali dates.
 */
export function ReportFilters({ report, selects = [] }: { report: { range: { from: string; to: string; preset: FinanceReportPreset | null } }; selects?: ReportSelect[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [custom, setCustom] = useState(report.range.preset === null);
  const [from, setFrom] = useState(report.range.from);
  const [to, setTo] = useState(report.range.to);
  const [error, setError] = useState('');

  function go(next: Record<string, string>) {
    const sp = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    start(() => router.replace(sp.size ? `${pathname}?${sp}` : pathname, { scroll: false }));
  }

  function preset(p: FinanceReportPreset) {
    setCustom(false);
    setError('');
    const r = financeReportPreset(p, tehranYmd(new Date()));
    setFrom(r.from);
    setTo(r.to);
    go(p === '30d' ? { from: '', to: '' } : r);
  }

  function apply() {
    if (!from || !to) return setError('هر دو تاریخ را انتخاب کنید.');
    if (from > to) return setError('تاریخ «از» باید پیش از «تا» باشد.');
    if (ymdSpan(from, to) > FINANCE_REPORT_MAX_DAYS) return setError('بازه حداکثر دو سال است.');
    setError('');
    go({ from, to });
  }

  const chip = (active: boolean) =>
    cn('inline-flex h-10 shrink-0 items-center rounded-full border px-4 text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus', active ? 'border-primary bg-primary-soft font-semibold text-text-strong' : 'border-border bg-surface text-muted hover:text-text');

  return (
    <div className="space-y-4 p-4" aria-busy={pending}>
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="بازه‌ی زمانی" className="flex flex-wrap gap-2">
          {FINANCE_REPORT_PRESETS.map((p) => (
            <button key={p} type="button" className={chip(!custom && report.range.preset === p)} aria-pressed={!custom && report.range.preset === p} onClick={() => preset(p)}>
              {FINANCE_REPORT_PRESET_LABELS[p]}
            </button>
          ))}
          <button type="button" className={chip(custom)} aria-pressed={custom} aria-expanded={custom} onClick={() => setCustom(true)}>
            <CalendarRange className="me-1.5 size-4" aria-hidden />
            بازه‌ی دلخواه
          </button>
        </div>
        {selects.map((f) => (
          <div key={f.param} className="ms-auto w-full sm:w-auto">
            <Select aria-label={f.label} className="w-full sm:min-w-64" value={params.get(f.param) ?? ''} onChange={(e) => go({ [f.param]: e.target.value })}>
              <option value="">{f.all}</option>
              {f.options.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </Select>
          </div>
        ))}
      </div>
      {custom ? (
        <div className="flex flex-wrap items-end gap-3 rounded-[12px] border border-border bg-surface-2/50 p-3">
          <Field id="report-from" label="از تاریخ" className="min-w-[260px] flex-1">
            <JalaliDateField id="report-from" label="از تاریخ" value={from} onChange={setFrom} invalid={!!error} />
          </Field>
          <Field id="report-to" label="تا تاریخ" className="min-w-[260px] flex-1" error={error || undefined}>
            <JalaliDateField id="report-to" label="تا تاریخ" value={to} onChange={setTo} invalid={!!error} describedBy={error ? 'report-to-error' : undefined} />
          </Field>
          <Button onClick={apply} loading={pending} className="mb-0.5">نمایش گزارش</Button>
        </div>
      ) : null}
    </div>
  );
}
