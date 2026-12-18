'use client';

import { COUNCIL_FILTERS, COUNCIL_FILTER_LABELS, type CouncilAdmissionPage } from '@radar/contracts';
import { cn, Input, Select } from '@radar/ui';
import { Search, X } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { toPersianDigits } from '@/lib/format';

/** Queue tabs, program and search, kept in the URL. Other council queues pass their own tabs (P-54). */
export function ApplicantFilters({
  programs,
  counts,
  tabs = COUNCIL_FILTERS,
  labels = COUNCIL_FILTER_LABELS,
}: {
  programs: CouncilAdmissionPage['programs'];
  counts: Record<string, number>;
  tabs?: readonly string[];
  labels?: Record<string, string>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [pending, start] = useTransition();
  const first = useRef(true);
  const filter = params.get('filter') ?? 'todo';

  function push(next: Record<string, string>) {
    const sp = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v && v !== 'all' && !(k === 'filter' && v === 'todo')) sp.set(k, v);
      else sp.delete(k);
    }
    start(() => router.replace(sp.size ? `${pathname}?${sp}` : pathname, { scroll: false }));
  }

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => push({ q: q.trim() }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="flex flex-col gap-3 p-3 lg:flex-row lg:items-center lg:justify-between" aria-busy={pending}>
      <div role="group" aria-label="صف" className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5 lg:mx-0 lg:px-0">
        {tabs.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={filter === k}
            onClick={() => push({ filter: k })}
            className={cn(
              'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-colors',
              filter === k ? 'border-text-strong bg-text-strong text-surface' : 'border-border text-muted hover:bg-surface-2 hover:text-text-strong',
            )}
          >
            {labels[k]}
            <span className="tabular text-xs opacity-80">{toPersianDigits(String(counts[k]))}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input type="search" aria-label="جست‌وجوی شرکت" placeholder="نام شرکت" value={q} onChange={(e) => setQ(e.target.value)} className="ps-9 pe-9 [&::-webkit-search-cancel-button]:hidden" />
          {q ? (
            <button type="button" onClick={() => setQ('')} className="absolute end-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-control text-muted hover:text-text" aria-label="پاک کردن جست‌وجو">
              <X className="size-4" aria-hidden />
            </button>
          ) : null}
        </div>
        {programs.length > 1 ? (
          <Select aria-label="برنامه" className="w-full sm:w-auto sm:min-w-48" value={params.get('program') ?? 'all'} onChange={(e) => push({ program: e.target.value })}>
            <option value="all">همه‌ی برنامه‌های من</option>
            {programs.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </Select>
        ) : null}
      </div>
    </div>
  );
}
