import type { Metadata } from 'next';
import { CompanyHeader } from '@/components/company/bits';
import { Failed } from '@/components/finance/bits';
import { CompanyFinancePage } from '@/components/finance/company-pages';
import { requireModule } from '@/components/workspace/workspace-route';
import { getCompanyFinance } from '@/lib/server-api';

export const metadata: Metadata = { title: 'خرید و پرداخت' };

export default async function CompanyFinanceRoute() {
  await requireModule('company', 'company.profile', ['active', 'limited']);
  const view = await getCompanyFinance().catch(() => null);
  return (
    <div className="space-y-6">
      <CompanyHeader title="خرید و پرداخت" subtitle="خرید دوره‌های آموزشی، پیش‌فاکتور، پرداخت آنلاین و فاکتورهای شرکت." current="finance" />
      {view ? <CompanyFinancePage view={view} /> : <Failed what="خرید و پرداخت" />}
    </div>
  );
}
