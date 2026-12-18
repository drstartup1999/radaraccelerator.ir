import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { MentorDashboardView } from '@/components/mentor/dashboard';
import { requireModule } from '@/components/workspace/workspace-route';
import { getMentorDashboard, getMentorshipSummary, getUpcomingEvents } from '@/lib/server-api';
import { MentorshipSummaryCard } from '@/components/mentorship/bits';
import { calendarOf } from '@/components/calendar/dates';
import { CALENDAR_API } from '@/components/calendar/paths';
import { UpcomingEvents } from '@/components/calendar/upcoming';

export const metadata: Metadata = { title: 'داشبورد منتور و ارزیاب' };

export default async function MentorDashboardPage() {
  const { me, nav } = await requireModule('mentor', 'mentor.dashboard');
  // Evaluators have no mentoring module (P-48); the card is for mentors only.
  const mentors = nav.items.some((i) => i.key === 'mentor.sessions' && i.state === 'active');
  const [d, upcoming, summary] = await Promise.all([
    getMentorDashboard().catch(() => null),
    getUpcomingEvents(CALENDAR_API.mentor).catch(() => null),
    mentors ? getMentorshipSummary().catch(() => null) : Promise.resolve(null),
  ]);
  if (d) return <MentorDashboardView d={d} mentorship={mentors ? <MentorshipSummaryCard s={summary} /> : null} upcoming={<UpcomingEvents kind="mentor" items={upcoming} cal={calendarOf(me)} />} />;
  return (
    <Card role="alert" className="px-6 py-14 text-center">
      <div className="font-semibold text-text-strong">داشبورد بارگذاری نشد</div>
      <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
    </Card>
  );
}
