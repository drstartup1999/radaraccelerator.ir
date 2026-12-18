import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { CouncilDashboardView } from '@/components/council/dashboard';
import { requireModule } from '@/components/workspace/workspace-route';
import { getCouncilDashboard, getUpcomingEvents } from '@/lib/server-api';
import { calendarOf } from '@/components/calendar/dates';
import { CALENDAR_API } from '@/components/calendar/paths';
import { UpcomingEvents } from '@/components/calendar/upcoming';

export const metadata: Metadata = { title: 'داشبورد شورای راهبردی' };

export default async function CouncilDashboardPage() {
  const { me } = await requireModule('council', 'council.dashboard');
  const [d, upcoming] = await Promise.all([getCouncilDashboard().catch(() => null), getUpcomingEvents(CALENDAR_API.council).catch(() => null)]);
  if (d) return <CouncilDashboardView d={d} upcoming={<UpcomingEvents kind="council" items={upcoming} cal={calendarOf(me)} />} />;
  return (
    <Card role="alert" className="px-6 py-14 text-center">
      <div className="font-semibold text-text-strong">داشبورد بارگذاری نشد</div>
      <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
    </Card>
  );
}
