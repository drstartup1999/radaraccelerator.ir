import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { MentorDashboardView } from '@/components/mentor/dashboard';
import { requireModule } from '@/components/workspace/workspace-route';
import { getMentorDashboard, getUpcomingEvents } from '@/lib/server-api';
import { calendarOf } from '@/components/calendar/dates';
import { CALENDAR_API } from '@/components/calendar/paths';
import { UpcomingEvents } from '@/components/calendar/upcoming';

export const metadata: Metadata = { title: 'داشبورد منتور و ارزیاب' };

export default async function MentorDashboardPage() {
  const { me } = await requireModule('mentor', 'mentor.dashboard');
  const [d, upcoming] = await Promise.all([getMentorDashboard().catch(() => null), getUpcomingEvents(CALENDAR_API.mentor).catch(() => null)]);
  if (d) return <MentorDashboardView d={d} upcoming={<UpcomingEvents kind="mentor" items={upcoming} cal={calendarOf(me)} />} />;
  return (
    <Card role="alert" className="px-6 py-14 text-center">
      <div className="font-semibold text-text-strong">داشبورد بارگذاری نشد</div>
      <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
    </Card>
  );
}
