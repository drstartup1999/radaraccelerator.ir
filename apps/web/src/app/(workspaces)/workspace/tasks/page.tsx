import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { CompanyTasks } from '@/components/tasks/company-tasks';
import { GatePage } from '@/components/workspace/gate-page';
import { companyNextStep, requireModule } from '@/components/workspace/workspace-route';
import { getCompanyTasks } from '@/lib/server-api';

export const metadata: Metadata = { title: 'وظایف و گزارش‌دهی' };

export default async function CompanyTasksPage() {
  const { item } = await requireModule('company', 'company.tasks', ['active', 'archived', 'limited', 'locked']);
  if (item.state === 'locked') return <GatePage item={item} next={await companyNextStep()} />;
  const v = await getCompanyTasks().catch(() => null);
  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">وظایف و گزارش‌دهی</h1>
        <p className="mt-1 max-w-3xl text-muted">{v?.programTitle ? `«${v.programTitle}» · ` : ''}وظایفی که کوچ برنامه به شما محول کرده، ارسال کار، بازخوردها و سابقه‌ی تحویل‌ها.</p>
      </div>
      {v ? (
        <CompanyTasks v={v} />
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">وظایف بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
