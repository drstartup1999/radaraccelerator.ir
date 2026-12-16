'use client';

import { Menu, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { PUBLIC_PAGES } from '@/lib/site';

export function MobileSiteNav() {
  const [open, setOpen] = useState(false);
  return (
    <div className="lg:hidden">
      <button type="button" className="grid size-10 place-items-center rounded-control hover:bg-surface-2" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={open ? 'بستن منو' : 'باز کردن منو'}>
        {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
      </button>
      {open ? (
        <nav aria-label="منوی سایت" className="absolute inset-x-0 top-[72px] border-b border-border bg-surface px-4 py-3 shadow-pop">
          <ul className="grid gap-1">
            {PUBLIC_PAGES.map((p) => (
              <li key={p.slug}>
                <Link href={`/${p.slug}`} onClick={() => setOpen(false)} className="block rounded-control px-3 py-3 hover:bg-surface-2">
                  {p.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/login" onClick={() => setOpen(false)} className="block rounded-control px-3 py-3 font-medium text-link hover:bg-surface-2">
                ورود
              </Link>
            </li>
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
