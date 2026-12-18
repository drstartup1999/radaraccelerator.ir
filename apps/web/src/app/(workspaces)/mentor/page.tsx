import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { MentorDashboardView } from '@/components/mentor/dashboard';
import { requireModule } from '@/components/workspace/workspace-route';
import { getMentorDashboard } from '@/lib/server-api';

export const metadata: Metadata = { title: 'داشبورد منتور و ارزیاب' };

export default async function MentorDashboardPage() {
  await requireModule('mentor', 'mentor.dashboard');
  const d = await getMentorDashboard().catch(() => null);
  if (d) return <MentorDashboardView d={d} />;
  return (
    <Card role="alert" className="px-6 py-14 text-center">
      <div className="font-semibold text-text-strong">داشبورد بارگذاری نشد</div>
      <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
    </Card>
  );
}
