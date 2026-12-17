import type { PublicProgram } from '@radar/contracts';
import { Badge, ChevronField, cn, StatePanel } from '@radar/ui';
import { ArrowLeft, CalendarClock, CloudOff } from 'lucide-react';
import Link from 'next/link';
import { formatJalaliDate, formatNumber } from '@/lib/format';

const day = (iso: string) => formatJalaliDate(new Date(iso), { day: 'numeric', month: 'long', year: 'numeric' });

/** Open calls first get the dark card; everything else is a calm card. Data comes from the programs module. */
export function ProgramCards({ programs, emptyText }: { programs: PublicProgram[] | null; emptyText: string }) {
  if (programs === null) {
    return (
      <div className="rounded-hero border border-border bg-surface">
        <StatePanel tone="danger" icon={<CloudOff />} title="فهرست برنامه‌ها الان در دسترس نیست" description="چند دقیقه‌ی دیگر دوباره سر بزنید. اگر مشکل ماند، از صفحه‌ی تماس به ما خبر بدهید." />
      </div>
    );
  }
  if (programs.length === 0) {
    return (
      <div className="rounded-hero border border-dashed border-border-strong bg-surface">
        <StatePanel icon={<CalendarClock />} title="فعلاً فراخوان بازی نداریم" description={emptyText} action={<Link href="/register" className="font-semibold text-link hover:underline">ساختن حساب شرکت</Link>} />
      </div>
    );
  }
  return (
    <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {programs.map((p) => (
        <li key={p.id} className={cn(programs.length === 1 && 'md:col-span-2')}>
          {p.applicationOpen ? <OpenCard p={p} /> : <PlainCard p={p} />}
        </li>
      ))}
    </ul>
  );
}

function Facts({ p, onInk }: { p: PublicProgram; onInk?: boolean }) {
  const facts = [
    p.startsOn ? `شروع: ${day(p.startsOn)}` : null,
    p.applicationOpen && p.applyUntil ? `مهلت درخواست: ${day(p.applyUntil)}` : null,
    p.capacity ? `ظرفیت: ${formatNumber(p.capacity)} شرکت` : null,
  ].filter(Boolean) as string[];
  if (!facts.length) return null;
  return (
    <ul className={cn('mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm', onInk ? 'text-on-ink/70' : 'text-muted')}>
      {facts.map((f) => <li key={f}>{f}</li>)}
    </ul>
  );
}

function OpenCard({ p }: { p: PublicProgram }) {
  return (
    <Link href="/programs" className="group relative flex h-full min-h-[240px] flex-col overflow-hidden rounded-hero border border-on-ink/10 bg-ink-block p-7 text-on-ink outline-offset-4 md:p-8">
      <ChevronField className="pointer-events-none absolute -end-16 -top-10 w-[360px] text-primary opacity-30" />
      <div className="relative flex flex-1 flex-col">
        <Badge dot className="self-start bg-primary text-black">در حال ثبت‌نام</Badge>
        <h3 className="mt-auto pt-10 text-2xl font-black leading-snug text-on-ink">{p.title}</h3>
        <Facts p={p} onInk />
        <span className="mt-6 inline-flex items-center gap-2 font-semibold text-primary">
          جزئیات و درخواست <ArrowLeft className="size-4 transition-transform duration-200 group-hover:-translate-x-1" aria-hidden />
        </span>
      </div>
    </Link>
  );
}

function PlainCard({ p }: { p: PublicProgram }) {
  const ongoing = p.status === 'ongoing';
  return (
    <Link href="/programs" className="group flex h-full min-h-[240px] flex-col rounded-hero border border-border bg-surface p-7 transition-colors duration-150 hover:border-border-strong md:p-8">
      <Badge dot tone={ongoing ? 'success' : undefined} className="self-start">{ongoing ? 'در حال برگزاری' : 'به‌زودی'}</Badge>
      <h3 className="mt-auto pt-10 text-2xl font-black leading-snug">{p.title}</h3>
      <Facts p={p} />
      <span className="mt-6 text-sm text-muted">{ongoing ? 'ثبت‌نام این دوره بسته شده است' : 'اطلاع‌رسانی بعد از باز شدن ثبت‌نام'}</span>
    </Link>
  );
}
