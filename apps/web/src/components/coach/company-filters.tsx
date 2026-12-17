'use client';

import { COACH_COMPANY_STATUSES, type CoachCompanyStatus } from '@radar/contracts';
import { cn, Input, Select } from '@radar/ui';
import { Search, X } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { toPersianDigits } from '@/lib/format';

const STATUS_CHIPS: { key: 'all' | CoachCompanyStatus; label: string }[] = [
  { key: 'all', label: 'همه' },
  { key: 'admission', label: 'متقاضی / در ارزیابی' },
  { key: 'active', label: 'شرکت‌کننده‌ی فعال' },
  { key: 'graduated', label: 'فارغ‌التحصیل' },
  { key: 'closed', label: 'رد یا انصراف' },
];

/** Search, status, program, "my companies" and sort, kept in the URL so a filtered list can be shared. */
export function CoachCompanyFilters({ programs, counts }: { programs: { id: string; title: string }[]; counts: Record<CoachCompanyStatus, number> }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [pending, start] = useTransition();
  const first = useRef(true);
  const status = (params.get('status') ?? 'all') as 'all' | CoachCompanyStatus;
  // Optimistic: the box changes at once, the list follows when the URL does.
  const [mine, setMine] = useState(params.get('mine') === '1');
  useEffect(() => setMine(params.get('mine') === '1'), [params]);
  const total = COACH_COMPANY_STATUSES.reduce((n, k) => n + counts[k], 0);

  function push(next: Record<string, string>) {
    const sp = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v && v !== 'all' && !(k === 'mine' && v === '0') && !(k === 'sort' && v === 'recent')) sp.set(k, v);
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
      <div role="group" aria-label="وضعیت شرکت" className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5">
        {STATUS_CHIPS.map((c) => (
          <button
            key={c.key}
            type="button"
            aria-pressed={status === c.key}
            onClick={() => push({ status: c.key })}
            className={cn(
              'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-colors',
              status === c.key ? 'border-text-strong bg-text-strong text-surface' : 'border-border text-muted hover:bg-surface-2 hover:text-text-strong',
            )}
          >
            {c.label}
            <span className="tabular text-xs opacity-80">{toPersianDigits(String(c.key === 'all' ? total : counts[c.key]))}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-[2]">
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
        <Select aria-label="ترتیب" className="w-full sm:w-auto" value={params.get('sort') ?? 'recent'} onChange={(e) => push({ sort: e.target.value })}>
          <option value="recent">تازه‌ترین تغییر</option>
          <option value="name">نام شرکت</option>
        </Select>
        <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-control border border-border px-3.5 text-sm font-medium text-text hover:bg-surface-2">
          <input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={mine} onChange={(e) => {
              setMine(e.target.checked);
              push({ mine: e.target.checked ? '1' : '0' });
            }} />
          فقط شرکت‌های من
        </label>
      </div>
    </div>
  );
}
