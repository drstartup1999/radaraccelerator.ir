import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { CoachDashboardView } from '@/components/coach/dashboard';
import { requireModule } from '@/components/workspace/workspace-route';
import { getCoachDashboard, getUpcomingEvents } from '@/lib/server-api';
import { calendarOf } from '@/components/calendar/dates';
import { CALENDAR_API } from '@/components/calendar/paths';
import { UpcomingEvents } from '@/components/calendar/upcoming';

export const metadata: Metadata = { title: 'داشبورد کوچ' };

export default async function CoachDashboardPage() {
  const { me } = await requireModule('coach', 'coach.dashboard');
  const [d, upcoming] = await Promise.all([getCoachDashboard().catch(() => null), getUpcomingEvents(CALENDAR_API.coach).catch(() => null)]);
  if (d) return <CoachDashboardView d={d} upcoming={<UpcomingEvents kind="coach" items={upcoming} cal={calendarOf(me)} />} />;
  return (
    <Card role="alert" className="px-6 py-14 text-center">
      <div className="font-semibold text-text-strong">داشبورد بارگذاری نشد</div>
      <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
    </Card>
  );
}
