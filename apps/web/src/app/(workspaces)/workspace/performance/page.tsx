import type { Metadata } from 'next';
import { Card } from '@radar/ui';
import { PerformanceView } from '@/components/company/performance';
import { GatePage } from '@/components/workspace/gate-page';
import { companyNextStep, requireModule } from '@/components/workspace/workspace-route';
import { getCompanyPerformance } from '@/lib/server-api';

export const metadata: Metadata = { title: 'عملکرد و سوابق' };

export default async function Page() {
  const { item } = await requireModule('company', 'company.performance', ['active', 'archived', 'locked']);
  if (item.state === 'locked') return <GatePage item={item} next={await companyNextStep()} />;
  const p = await getCompanyPerformance().catch(() => null);
  if (!p) {
    return (
      <Card role="alert" className="px-6 py-14 text-center">
        <div className="font-semibold text-text-strong">عملکرد و سوابق بارگذاری نشد</div>
        <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
      </Card>
    );
  }
  return <PerformanceView p={p} />;
}
