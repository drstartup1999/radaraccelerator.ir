'use client';

import { FORM_PURPOSES, FORM_PURPOSE_LABELS, FORM_TEMPLATE_STATUS_LABELS, type FormTemplateStatus } from '@radar/contracts';
import { cn, Input, Select } from '@radar/ui';
import { Search, X } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { formatNumber } from '@/lib/format';

/** Search, use and status filters kept in the URL. Active is the default view. */
export function TemplateFilters({ counts }: { counts: Record<FormTemplateStatus, number> | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [pending, start] = useTransition();
  const first = useRef(true);
  const status = params.get('status') ?? 'active';
  const purpose = params.get('purpose') ?? 'all';

  function push(next: Record<string, string>, defaults: Record<string, string> = { status: 'active', purpose: 'all', q: '' }) {
    const sp = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v && v !== defaults[k]) sp.set(k, v);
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

  const chips: { key: string; label: string; count: number | null }[] = [
    { key: 'active', label: FORM_TEMPLATE_STATUS_LABELS.active, count: counts?.active ?? null },
    { key: 'archived', label: FORM_TEMPLATE_STATUS_LABELS.archived, count: counts?.archived ?? null },
    { key: 'all', label: 'همه', count: counts ? counts.active + counts.archived : null },
  ];

  return (
    <div className="space-y-3 p-3" aria-busy={pending}>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            type="search"
            aria-label="جست‌وجوی قالب"
            placeholder="نام قالب"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="ps-9 pe-9 [&::-webkit-search-cancel-button]:hidden"
          />
          {q ? (
            <button type="button" onClick={() => setQ('')} className="absolute end-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-control text-muted hover:text-text" aria-label="پاک کردن جست‌وجو">
              <X className="size-4" aria-hidden />
            </button>
          ) : null}
        </div>
        <div className="sm:w-60">
          <Select aria-label="کاربرد" value={purpose} onChange={(e) => push({ purpose: e.target.value })}>
            <option value="all">همه‌ی کاربردها</option>
            {FORM_PURPOSES.map((p) => (
              <option key={p} value={p}>{FORM_PURPOSE_LABELS[p]}</option>
            ))}
          </Select>
        </div>
      </div>
      <div role="group" aria-label="وضعیت" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
        {chips.map((c) => {
          const active = status === c.key;
          return (
            <button
              key={c.key}
              type="button"
              aria-pressed={active}
              onClick={() => push({ status: c.key })}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors',
                active ? 'border-text-strong bg-text-strong text-bg' : 'border-border bg-surface text-muted hover:border-border-strong hover:text-text-strong',
              )}
            >
              {c.label}
              {c.count !== null ? <span className={cn('tabular text-xs', active ? 'opacity-80' : 'text-muted')}>{formatNumber(c.count)}</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
