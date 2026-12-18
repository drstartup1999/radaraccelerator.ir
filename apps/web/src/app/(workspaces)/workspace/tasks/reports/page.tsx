import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { CompanyTasksTabs } from '@/components/reports/bits';
import { CompanyReports } from '@/components/reports/company-reports';
import { COMPANY_TASKS } from '@/components/tasks/paths';
import { GatePage } from '@/components/workspace/gate-page';
import { companyNextStep, requireModule } from '@/components/workspace/workspace-route';
import { getCompanyReports } from '@/lib/server-api';

export const metadata: Metadata = { title: 'گزارش‌های دوره‌ای' };

export default async function CompanyReportsPage() {
  const { item } = await requireModule('company', 'company.tasks', ['active', 'archived', 'limited', 'locked']);
  if (item.state === 'locked') return <GatePage item={item} next={await companyNextStep()} />;
  // Applicants have admission work only; reports start with the program (P-44).
  if (item.state === 'limited') redirect(COMPANY_TASKS);
  const v = await getCompanyReports().catch(() => null);
  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">وظایف و گزارش‌دهی</h1>
        <p className="mt-1 max-w-3xl text-muted">{v?.programTitle ? `«${v.programTitle}» · ` : ''}گزارش‌های دوره‌ای پیشرفت، ارسال فرم هر دوره و بازخورد کوچ.</p>
      </div>
      <CompanyTasksTabs active="reports" owed={v ? v.counts.due + v.counts.draft + v.counts.revision : undefined} />
      {v ? (
        <CompanyReports v={v} />
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">گزارش‌ها بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
