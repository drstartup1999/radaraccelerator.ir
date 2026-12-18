import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { CompanyDashboardView } from '@/components/company/dashboard';
import { requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getCompanyDashboard, getUpcomingEvents } from '@/lib/server-api';
import { calendarOf } from '@/components/calendar/dates';
import { CALENDAR_API } from '@/components/calendar/paths';
import { UpcomingEvents } from '@/components/calendar/upcoming';

export const metadata: Metadata = { title: 'داشبورد' };

export default async function CompanyDashboardPage() {
  const { me } = await requireModule('company', 'company.dashboard');
  let d: Awaited<ReturnType<typeof getCompanyDashboard>> | null = null;
  let status = 0;
  try {
    d = await getCompanyDashboard();
  } catch (e) {
    status = e instanceof ApiError ? e.status : 0;
  }
  if (d) {
    const upcoming = d.position === 'applicant' || d.position === 'participant' ? await getUpcomingEvents(CALENDAR_API.company).catch(() => null) : null;
    return <CompanyDashboardView d={d} upcoming={<UpcomingEvents kind="company" items={upcoming} cal={calendarOf(me)} lead="جلسه‌ها، مصاحبه‌ها و کلاس‌های شرکت شما." />} />;
  }
  return (
    <Card role="alert" className="px-6 py-14 text-center">
      <div className="font-semibold text-text-strong">{status === 403 ? 'حساب شما به شرکتی وصل نیست' : 'داشبورد بارگذاری نشد'}</div>
      <p className="mt-1 text-sm text-muted">{status === 403 ? 'اگر از تیم شرکتی برداشته شده‌اید، از مالک حساب آن شرکت بخواهید دوباره شما را اضافه کند.' : 'اتصال را بررسی کنید و صفحه را دوباره باز کنید.'}</p>
    </Card>
  );
}
