import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { CompanyTasksTabs } from '@/components/reports/bits';
import { CompanyTasks } from '@/components/tasks/company-tasks';
import { GatePage } from '@/components/workspace/gate-page';
import { companyNextStep, requireModule } from '@/components/workspace/workspace-route';
import { getCompanyReports, getCompanyTasks } from '@/lib/server-api';

export const metadata: Metadata = { title: 'وظایف و گزارش‌دهی' };

export default async function CompanyTasksPage() {
  const { item } = await requireModule('company', 'company.tasks', ['active', 'archived', 'limited', 'locked']);
  if (item.state === 'locked') return <GatePage item={item} next={await companyNextStep()} />;
  const [v, reports] = await Promise.all([getCompanyTasks().catch(() => null), item.state === 'limited' ? null : getCompanyReports().catch(() => null)]);
  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">وظایف و گزارش‌دهی</h1>
        <p className="mt-1 max-w-3xl text-muted">{v?.programTitle ? `«${v.programTitle}» · ` : ''}وظایفی که کوچ برنامه به شما محول کرده، گزارش‌های دوره‌ای، ارسال کار، بازخوردها و سابقه‌ی تحویل‌ها.</p>
      </div>
      {item.state !== 'limited' ? <CompanyTasksTabs active="tasks" owed={reports ? reports.counts.due + reports.counts.draft + reports.counts.revision : undefined} /> : null}
      {v ? (
        <CompanyTasks v={v} />
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">وظایف بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
