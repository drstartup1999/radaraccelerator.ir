import { parseReportKey } from '@radar/contracts';
import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { BackLink } from '@/components/admin/users/bits';
import { CompanyReportView } from '@/components/reports/company-reports';
import { reportTitle } from '@/components/reports/titles';
import { COMPANY_REPORTS, COMPANY_TASKS } from '@/components/tasks/paths';
import { GatePage } from '@/components/workspace/gate-page';
import { companyNextStep, requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getCompanyReport } from '@/lib/server-api';

export const metadata: Metadata = { title: 'گزارش دوره‌ای' };

export default async function CompanyReportPage({ params }: { params: Promise<{ key: string }> }) {
  const { item } = await requireModule('company', 'company.tasks', ['active', 'archived', 'limited', 'locked']);
  if (item.state === 'locked') return <GatePage item={item} next={await companyNextStep()} />;
  if (item.state === 'limited') redirect(COMPANY_TASKS);
  const { key } = await params;
  const k = decodeURIComponent(key);
  if (!parseReportKey(k)) notFound();
  let r;
  try {
    r = await getCompanyReport(k);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) notFound();
    r = null;
  }
  return (
    <div className="space-y-6">
      <BackLink href={COMPANY_REPORTS}>گزارش‌های دوره‌ای</BackLink>
      {r ? (
        <>
          <h1 className="text-2xl font-bold md:text-[28px]">{reportTitle(r)}</h1>
          <CompanyReportView key={`${r.status}-${r.submissionsList.length}`} r={r} />
        </>
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">گزارش بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
