import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { AdminDashboard } from '@/components/admin/dashboard/view';
import { requireModule } from '@/components/workspace/workspace-route';
import { getAdminDashboard } from '@/lib/server-api';

export const metadata: Metadata = { title: 'داشبورد مدیریت' };

export default async function AdminDashboardPage() {
  const { me } = await requireModule('admin', 'admin.dashboard');
  const d = await getAdminDashboard().catch(() => null);
  if (d) return <AdminDashboard name={me.fullName} d={d} />;
  return (
    <Card role="alert" className="px-6 py-14 text-center">
      <div className="font-semibold text-text-strong">داشبورد بارگذاری نشد</div>
      <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
    </Card>
  );
}
