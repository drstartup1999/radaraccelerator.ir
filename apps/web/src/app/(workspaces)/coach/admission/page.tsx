import { buttonVariants, Card, StatTile } from '@radar/ui';
import { FileClock } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AdmissionFilters } from '@/components/coach/admission-filters';
import { AdmissionList } from '@/components/coach/admission-list';
import { COACH_ADMISSION, coachEvaluationHref } from '@/components/coach/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { formatJalaliDate, formatNumber } from '@/lib/format';
import { getCoachAdmission } from '@/lib/server-api';

export const metadata: Metadata = { title: 'پذیرش و ارزیابی' };

type Search = { filter?: string; mine?: string; program?: string; q?: string };

export default async function CoachAdmissionPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireModule('coach', 'coach.admission');
  const sp = await searchParams;
  const data = await getCoachAdmission({ filter: sp.filter, mine: sp.mine, program: sp.program, q: sp.q }).catch(() => null);
  const filtered = !!(sp.q || sp.mine === '1' || (sp.program && sp.program !== 'all'));
  const tiles = data
    ? [
        { label: 'منتظر ارزیابی کوچ‌ها', value: data.counts.todo, href: COACH_ADMISSION },
        { label: 'پیش‌نویس‌های من', value: data.counts.drafts, href: '#drafts' },
        { label: 'زیر حد نصاب', value: data.counts.held, href: `${COACH_ADMISSION}?filter=held` },
        { label: 'درخواست تکمیلی باز', value: data.counts.openRequests, href: `${COACH_ADMISSION}?filter=all` },
      ]
    : [];
  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">پذیرش و ارزیابی</h1>
        <p className="mt-1 text-muted">بررسی رزومه، مصاحبه‌ی اولیه و پیگیری مدارک متقاضیان برنامه‌های شما. تصمیم نهایی با مدیر و شورای راهبردی است.</p>
      </div>
      {data ? (
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {tiles.map((t) => (
            <li key={t.label}>
              <Link href={t.href} className="block h-full rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                <StatTile label={t.label} value={formatNumber(t.value)} className="h-full transition-colors hover:bg-surface-2/60" />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_320px]">
        <Card className="min-w-0 overflow-hidden p-0">
          {data ? <AdmissionFilters programs={data.programs} counts={data.counts} /> : null}
          <div className="border-t border-border">
            {data ? (
              <AdmissionList data={data} filtered={filtered} />
            ) : (
              <div role="alert" className="px-6 py-14 text-center">
                <div className="font-semibold text-text-strong">فهرست متقاضیان بارگذاری نشد</div>
                <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
                <Link href={COACH_ADMISSION} className={`${buttonVariants({ variant: 'secondary', size: 'sm' })} mt-4`}>بارگذاری دوباره</Link>
              </div>
            )}
          </div>
        </Card>
        {data ? (
          <Card id="drafts" className="h-fit min-w-0">
            <h2 className="border-b border-border px-5 py-4 text-lg font-semibold">پیش‌نویس‌های من</h2>
            {data.myDrafts.length ? (
              <ul className="divide-y divide-border">
                {data.myDrafts.map((d) => (
                  <li key={d.id}>
                    <Link href={coachEvaluationHref(d.id)} className="flex items-center gap-3 px-5 py-3.5 hover:bg-surface-2/60">
                      <FileClock className="size-5 shrink-0 text-muted" aria-hidden />
                      <div className="min-w-0">
                        <div className="truncate font-medium text-text-strong">{d.company.name}</div>
                        <div className="text-[13px] text-muted">{d.stageLabel} · {formatJalaliDate(new Date(d.updatedAt), { day: 'numeric', month: 'long' })}</div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-muted">ارزیابی نیمه‌کاره‌ای ندارید.</p>
            )}
          </Card>
        ) : null}
      </div>
    </div>
  );
}
