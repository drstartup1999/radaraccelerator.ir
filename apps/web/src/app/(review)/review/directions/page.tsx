import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DIRECTIONS, PAGES, reviewEnabled } from '@/components/review/directions';

export const metadata: Metadata = { title: 'انتخاب جهت بصری', robots: { index: false, follow: false } };

export default function DirectionsIndex() {
  if (!reviewEnabled()) notFound();
  return (
    <main id="main" className="mx-auto max-w-[1100px] px-5 py-14 md:px-8">
      <div className="text-sm text-muted">نقطه‌ی بازبینی ۱.۱</div>
      <h1 className="mt-1 text-3xl font-bold">سه جهت بصری برای رادار</h1>
      <p className="mt-3 max-w-[64ch] leading-8 text-muted">
        هر سه با همان رنگ‌ها و فونت برند ساخته شده‌اند و فقط شخصیت، چیدمان و زبان گرافیکی فرق می‌کند. یکی را انتخاب کنید یا بگویید از هر کدام چه چیزی را می‌خواهید. داده‌ها نمونه هستند.
      </p>
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {Object.entries(DIRECTIONS).map(([key, d]) => (
          <Card key={key} className="flex flex-col p-6">
            <div className="text-sm text-muted">جهت {d.letter}</div>
            <h2 className="mt-1 text-xl font-bold">{d.name}</h2>
            <p className="mt-3 flex-1 text-sm leading-7 text-muted">{d.summary}</p>
            <ul className="mt-5 space-y-2 text-sm">
              {Object.entries(PAGES).map(([p, label]) => (
                <li key={p} className="flex items-center justify-between gap-2">
                  <span>{label}</span>
                  <span className="flex gap-3">
                    <Link className="text-link hover:underline" href={`/review/directions/${key}/${p}`}>روشن</Link>
                    <Link className="text-link hover:underline" href={`/review/directions/${key}/${p}?theme=dark`}>تیره</Link>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </main>
  );
}
