'use client';

import { ROLE_LABELS, ROLES, USER_STATUSES, USER_STATUS_LABELS } from '@radar/contracts';
import { Input, Select } from '@radar/ui';
import { Search, X } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';

/** Search, role and status filters kept in the URL, so a filtered list can be shared or reloaded. */
export function UserFilters() {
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
          aria-label="جست‌وجوی کاربر"
          placeholder="نام، شماره‌ی موبایل یا ایمیل"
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
      <Select aria-label="نقش" className="min-w-40" value={params.get('role') ?? 'all'} onChange={(e) => push({ role: e.target.value })}>
        <option value="all">همه‌ی نقش‌ها</option>
        {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
      </Select>
      <Select aria-label="وضعیت" className="min-w-36" value={params.get('status') ?? 'all'} onChange={(e) => push({ status: e.target.value })}>
        <option value="all">همه‌ی وضعیت‌ها</option>
        {USER_STATUSES.map((s) => <option key={s} value={s}>{USER_STATUS_LABELS[s]}</option>)}
      </Select>
    </div>
  );
}
