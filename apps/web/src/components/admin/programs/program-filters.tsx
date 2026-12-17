'use client';

import { PROGRAM_STATUSES, PROGRAM_STATUS_LABELS, type AdminProgramPage } from '@radar/contracts';
import { cn, Input } from '@radar/ui';
import { Search, X } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { formatNumber } from '@/lib/format';

/** Search and status filters kept in the URL. Status chips carry their counts so the page reads at a glance. */
export function ProgramFilters({ counts }: { counts: AdminProgramPage['counts'] | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [pending, start] = useTransition();
  const first = useRef(true);
  const status = params.get('status') ?? 'all';

  function push(next: Record<string, string>) {
    const sp = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v && v !== 'all') sp.set(k, v);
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
    const t = setTimeout(() => push({ q: q.trim() }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="space-y-3 p-3" aria-busy={pending}>
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <Input
          type="search"
          aria-label="جست‌وجوی برنامه"
          placeholder="نام یا نشانی برنامه"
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
      <div role="group" aria-label="وضعیت" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
        {(['all', ...PROGRAM_STATUSES] as const).map((s) => {
          const active = status === s;
          return (
            <button
              key={s}
              type="button"
              aria-pressed={active}
              onClick={() => push({ status: s })}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors',
                active ? 'border-text-strong bg-text-strong text-bg' : 'border-border bg-surface text-muted hover:border-border-strong hover:text-text-strong',
              )}
            >
              {s === 'all' ? 'همه' : PROGRAM_STATUS_LABELS[s]}
              {counts ? <span className={cn('tabular text-xs', active ? 'opacity-80' : 'text-muted')}>{formatNumber(counts[s])}</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
