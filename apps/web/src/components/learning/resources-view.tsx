'use client';

import type { CompanyResourcesView } from '@radar/contracts';
import { Alert, Badge, Button, buttonVariants, Card, Input, Select, StatePanel } from '@radar/ui';
import { Download, FolderOpen, Search } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { fileLine, KindIcon, n } from './bits';
import { companyCourseHref, learningFileHref } from './paths';

/** Company › Program & Learning › learning resources: every live file of the courses the company sees (Company spec §13.3 C). */
export function ResourcesView({ v }: { v: CompanyResourcesView }) {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const shown = useMemo(() => {
    const t = q.trim();
    return v.resources.filter((r) => (!t || r.title.includes(t) || (r.description ?? '').includes(t)) && (!category || r.category === category));
  }, [v.resources, q, category]);
  const filtered = !!(q || category);
  return (
    <div className="space-y-5">
      {v.state === 'archived' ? <Alert tone="info" title="فقط‌خواندنی">برنامه‌ی شما به پایان رسیده است؛ منابع دوره‌هایی که گذرانده‌اید برای دریافت باز است.</Alert> : null}
      <Card className="min-w-0 overflow-hidden p-0">
        {v.resources.length ? (
          <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-[minmax(0,1fr)_240px] md:px-5">
            <div className="relative min-w-0">
              <label htmlFor="res-q" className="sr-only">جست‌وجو</label>
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <Input id="res-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="جست‌وجو در منابع" className="ps-9" />
            </div>
            <div>
              <label htmlFor="res-cat" className="sr-only">فیلتر دسته</label>
              <Select id="res-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">{`همه‌ی دسته‌ها (${n(v.resources.length)})`}</option>
                {v.categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </div>
          </div>
        ) : null}
        {shown.length ? (
          <ul className="divide-y divide-border">
            {shown.map((r) => (
              <li key={r.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center md:px-5">
                <div className="flex min-w-0 flex-1 gap-3">
                  <KindIcon kind={r.file.kind} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-text-strong">{r.title}</span>
                      <Badge tone="neutral">{r.category}</Badge>
                    </div>
                    {r.description ? <p className="mt-1 text-[14px] leading-7 text-text">{r.description}</p> : null}
                    <p className="mt-1 text-[13px] text-muted">
                      {fileLine(r.file.kind, r.file.size)}
                      {' · '}
                      {r.courses.map((c, i) => (
                        <span key={c.id}>{i ? '، ' : 'از دوره‌ی '}<Link href={companyCourseHref(c.id)} className="text-link hover:underline">{c.title}</Link></span>
                      ))}
                    </p>
                  </div>
                </div>
                <a href={learningFileHref(r.id)} className={buttonVariants({ variant: 'secondary', size: 'sm' })} aria-label={`دریافت ${r.title}`}>
                  <Download aria-hidden /> دریافت
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <StatePanel
            icon={<FolderOpen aria-hidden />}
            title={filtered ? 'منبعی با این فیلترها پیدا نشد' : 'هنوز منبع آموزشی‌ای ندارید'}
            description={filtered ? 'فیلترها را تغییر دهید یا پاک کنید.' : 'سندها، قالب‌ها و ابزارهای کاربردی دوره‌های برنامه همین‌جا جمع می‌شوند.'}
            action={filtered ? <Button variant="secondary" size="sm" onClick={() => { setQ(''); setCategory(''); }}>پاک‌کردن فیلترها</Button> : undefined}
          />
        )}
      </Card>
    </div>
  );
}
