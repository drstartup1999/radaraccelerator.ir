import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BackLink } from '@/components/admin/users/bits';
import { COMPANY_TASKS } from '@/components/tasks/paths';
import { CompanyTaskView } from '@/components/tasks/company-tasks';
import { GatePage } from '@/components/workspace/gate-page';
import { companyNextStep, requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getCompanyTask } from '@/lib/server-api';

export const metadata: Metadata = { title: 'وظیفه' };

export default async function CompanyTaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { item } = await requireModule('company', 'company.tasks', ['active', 'archived', 'limited', 'locked']);
  if (item.state === 'locked') return <GatePage item={item} next={await companyNextStep()} />;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  let t;
  try {
    t = await getCompanyTask(id);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) notFound();
    t = null;
  }
  return (
    <div className="space-y-6">
      <BackLink href={COMPANY_TASKS}>وظایف و گزارش‌دهی</BackLink>
      {t ? (
        <>
          <h1 className="text-2xl font-bold md:text-[28px]">{t.title}</h1>
          <CompanyTaskView key={t.updatedAt + t.submissionsList.length} t={t} />
        </>
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">وظیفه بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
