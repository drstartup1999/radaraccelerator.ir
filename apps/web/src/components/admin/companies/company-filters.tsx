'use client';

import { Input, Select } from '@radar/ui';
import { Search, X } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';

/** Search and program filter kept in the URL, so a filtered list can be shared or reloaded. */
export function CompanyFilters({ programs }: { programs: { id: string; title: string }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [pending, start] = useTransition();
  const first = useRef(true);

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
    <div className="flex flex-wrap items-center gap-2 p-3" aria-busy={pending}>
      <div className="relative min-w-[220px] flex-[2]">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <Input
          type="search"
          aria-label="جست‌وجوی شرکت"
          placeholder="نام شرکت"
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
      <Select aria-label="برنامه" className="w-full sm:w-auto sm:min-w-48" value={params.get('program') ?? 'all'} onChange={(e) => push({ program: e.target.value })}>
        <option value="all">همه‌ی برنامه‌ها</option>
        {programs.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        <option value="none">بدون برنامه</option>
      </Select>
    </div>
  );
}
