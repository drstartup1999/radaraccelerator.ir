import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { CompanyDashboardView } from '@/components/company/dashboard';
import { requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getCompanyDashboard } from '@/lib/server-api';

export const metadata: Metadata = { title: 'داشبورد' };

export default async function CompanyDashboardPage() {
  await requireModule('company', 'company.dashboard');
  let d: Awaited<ReturnType<typeof getCompanyDashboard>> | null = null;
  let status = 0;
  try {
    d = await getCompanyDashboard();
  } catch (e) {
    status = e instanceof ApiError ? e.status : 0;
  }
  if (d) return <CompanyDashboardView d={d} />;
  return (
    <Card role="alert" className="px-6 py-14 text-center">
      <div className="font-semibold text-text-strong">{status === 403 ? 'حساب شما به شرکتی وصل نیست' : 'داشبورد بارگذاری نشد'}</div>
      <p className="mt-1 text-sm text-muted">{status === 403 ? 'اگر از تیم شرکتی برداشته شده‌اید، از مالک حساب آن شرکت بخواهید دوباره شما را اضافه کند.' : 'اتصال را بررسی کنید و صفحه را دوباره باز کنید.'}</p>
    </Card>
  );
}
