import { parseReportKey } from '@radar/contracts';
import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BackLink } from '@/components/admin/users/bits';
import { CoachReportPanel } from '@/components/reports/coach-reports';
import { reportTitle } from '@/components/reports/titles';
import { coachReportsHref } from '@/components/tasks/paths';
import { requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getCoachReport } from '@/lib/server-api';

export const metadata: Metadata = { title: 'گزارش دوره‌ای' };

export default async function CoachReportPage({ params }: { params: Promise<{ companyId: string; key: string }> }) {
  await requireModule('coach', 'coach.monitoring');
  const { companyId, key } = await params;
  const k = decodeURIComponent(key);
  if (!/^[0-9a-f-]{36}$/i.test(companyId) || !parseReportKey(k)) notFound();
  let view;
  try {
    view = await getCoachReport(companyId, k);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) notFound();
    view = null;
  }
  return (
    <div className="space-y-6">
      <BackLink href={coachReportsHref(companyId)}>{view ? `گزارش‌های ${view.companyName}` : 'گزارش‌های شرکت'}</BackLink>
      {view ? (
        <>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold md:text-[28px]">{reportTitle(view)}</h1>
            <p className="mt-1 text-muted">{view.companyName} · {view.programTitle}</p>
          </div>
          <CoachReportPanel key={`${view.status}-${view.submissionsList.length}`} initial={view} />
        </>
      ) : (
        <Card role="alert" className="px-6 py-14 text-center">
          <div className="font-semibold text-text-strong">گزارش بارگذاری نشد</div>
          <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
        </Card>
      )}
    </div>
  );
}
