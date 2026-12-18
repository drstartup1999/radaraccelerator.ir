import { buttonVariants, Card } from '@radar/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { COACH_MONITORING } from '@/components/coach/bits';
import { MonitoringList } from '@/components/coach/monitoring-list';
import { ReviewQueue } from '@/components/tasks/review-queue';
import { requireModule } from '@/components/workspace/workspace-route';
import { formatNumber } from '@/lib/format';
import { getCoachMonitoring } from '@/lib/server-api';

export const metadata: Metadata = { title: 'پایش و پیشرفت' };

export default async function CoachMonitoringPage({ searchParams }: { searchParams: Promise<{ q?: string; program?: string }> }) {
  await requireModule('coach', 'coach.monitoring');
  const sp = await searchParams;
  const data = await getCoachMonitoring({ q: sp.q, program: sp.program }).catch(() => null);
  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">پایش و پیشرفت</h1>
        <p className="mt-1 max-w-3xl text-muted">{data ? `${formatNumber(data.rows.length)} شرکت پذیرفته‌شده. ` : ''}نقشه‌ی راه، وظایف و تحویل‌های هر شرکت؛ شما آن‌ها را با پیشرفت شرکت تنظیم و بررسی می‌کنید.</p>
      </div>
      {data ? (
        <>
          {data.awaitingReview.length ? <ReviewQueue items={data.awaitingReview} /> : null}
          <MonitoringList data={data} />
        </>
      ) : (
        <Card role="alert" className="px-6 py-14 text-center">
          <div className="font-semibold text-text-strong">فهرست شرکت‌ها بارگذاری نشد</div>
          <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
          <Link href={COACH_MONITORING} className={`${buttonVariants({ variant: 'secondary', size: 'sm' })} mt-4`}>بارگذاری دوباره</Link>
        </Card>
      )}
    </div>
  );
}
