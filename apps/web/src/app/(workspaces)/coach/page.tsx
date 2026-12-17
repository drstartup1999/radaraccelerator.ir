import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { CoachDashboardView } from '@/components/coach/dashboard';
import { requireModule } from '@/components/workspace/workspace-route';
import { getCoachDashboard } from '@/lib/server-api';

export const metadata: Metadata = { title: 'داشبورد کوچ' };

export default async function CoachDashboardPage() {
  await requireModule('coach', 'coach.dashboard');
  const d = await getCoachDashboard().catch(() => null);
  if (d) return <CoachDashboardView d={d} />;
  return (
    <Card role="alert" className="px-6 py-14 text-center">
      <div className="font-semibold text-text-strong">داشبورد بارگذاری نشد</div>
      <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
    </Card>
  );
}
