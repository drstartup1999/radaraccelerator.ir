import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { CouncilDashboardView } from '@/components/council/dashboard';
import { requireModule } from '@/components/workspace/workspace-route';
import { getCouncilDashboard } from '@/lib/server-api';

export const metadata: Metadata = { title: 'داشبورد شورای راهبردی' };

export default async function CouncilDashboardPage() {
  await requireModule('council', 'council.dashboard');
  const d = await getCouncilDashboard().catch(() => null);
  if (d) return <CouncilDashboardView d={d} />;
  return (
    <Card role="alert" className="px-6 py-14 text-center">
      <div className="font-semibold text-text-strong">داشبورد بارگذاری نشد</div>
      <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
    </Card>
  );
}
