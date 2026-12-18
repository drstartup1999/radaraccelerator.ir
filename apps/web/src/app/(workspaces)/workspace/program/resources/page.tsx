import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { CompanyProgramTabs } from '@/components/learning/bits';
import { COMPANY_PROGRAM } from '@/components/learning/paths';
import { ResourcesView } from '@/components/learning/resources-view';
import { requireModule } from '@/components/workspace/workspace-route';
import { getCompanyResources } from '@/lib/server-api';

export const metadata: Metadata = { title: 'منابع آموزشی' };

export default async function CompanyResourcesPage() {
  const { item } = await requireModule('company', 'company.learning', ['active', 'archived', 'preview', 'locked']);
  if (item.state === 'preview' || item.state === 'locked') redirect(COMPANY_PROGRAM);
  const v = await getCompanyResources().catch(() => null);
  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">برنامه و آموزش</h1>
        <p className="mt-1 text-muted">سندها، قالب‌ها، ابزارها و مراجع دوره‌های برنامه‌ی شما.</p>
      </div>
      <CompanyProgramTabs active="resources" resources={v?.resources.length} />
      {v ? (
        <ResourcesView v={v} />
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">منابع بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
