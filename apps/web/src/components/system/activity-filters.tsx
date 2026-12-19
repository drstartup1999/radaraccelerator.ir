'use client';

import { Button, Field, Input, Select } from '@radar/ui';
import { Search, X } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { JalaliDateField } from '@/components/admin/programs/jalali-date-field';

/** Filters of the activity history, kept in the URL: text, group, record id and a Jalali date range. */
export function ActivityFilters({ groups }: { groups: { key: string; label: string; count: number }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [from, setFrom] = useState(params.get('from') ?? '');
  const [to, setTo] = useState(params.get('to') ?? '');
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const first = useRef(true);
  function push(next: Record<string, string>) {
    const sp = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    sp.delete('page');
    start(() => router.replace(sp.size ? `${pathname}?${sp}` : pathname, { scroll: false }));
  }
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => push({ q: q.trim() }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  function range() {
    if (from && to && from > to) return setError('تاریخ «از» باید پیش از «تا» باشد.');
    setError('');
    push({ from, to });
  }
  return (
    <div className="space-y-3 p-3" aria-busy={pending}>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[2fr_1fr]">
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input type="search" aria-label="جست‌وجو در تاریخچه" placeholder="نوع عمل (مثلاً ticket.replied)، شناسه‌ی رکورد یا IP" value={q} onChange={(e) => setQ(e.target.value)} className="ps-9 pe-9 [&::-webkit-search-cancel-button]:hidden" />
          {q ? (
            <button type="button" onClick={() => setQ('')} className="absolute end-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-control text-muted hover:text-text" aria-label="پاک کردن جست‌وجو">
              <X className="size-4" aria-hidden />
            </button>
          ) : null}
        </div>
        <Select aria-label="بخش" value={params.get('group') ?? ''} onChange={(e) => push({ group: e.target.value })}>
          <option value="">همه‌ی بخش‌ها</option>
          {groups.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
        </Select>
      </div>
      <details className="rounded-[12px] border border-border bg-surface-2/40" open={!!(params.get('from') || params.get('to'))}>
        <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium text-text-strong">بازه‌ی زمانی</summary>
        <div className="flex flex-wrap items-end gap-3 border-t border-border p-3">
          <Field id="act-from" label="از تاریخ" className="min-w-[260px] flex-1">
            <JalaliDateField id="act-from" label="از تاریخ" value={from} onChange={setFrom} invalid={!!error} />
          </Field>
          <Field id="act-to" label="تا تاریخ" className="min-w-[260px] flex-1" error={error || undefined}>
            <JalaliDateField id="act-to" label="تا تاریخ" value={to} onChange={setTo} invalid={!!error} />
          </Field>
          <div className="mb-0.5 flex gap-2">
            <Button variant="secondary" onClick={range} loading={pending}>اعمال</Button>
            {params.get('from') || params.get('to') ? (
              <Button
                variant="ghost"
                onClick={() => {
                  setFrom('');
                  setTo('');
                  push({ from: '', to: '' });
                }}
              >
                همه‌ی زمان‌ها
              </Button>
            ) : null}
          </div>
        </div>
      </details>
    </div>
  );
}
