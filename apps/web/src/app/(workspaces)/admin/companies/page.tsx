import { buttonVariants, Card } from '@radar/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { COMPANIES_BASE } from '@/components/admin/companies/bits';
import { CompanyFilters } from '@/components/admin/companies/company-filters';
import { CompanyList } from '@/components/admin/companies/company-list';
import { AdminCompaniesTabs } from '@/components/partners/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { formatNumber } from '@/lib/format';
import { getAdminCompanies } from '@/lib/server-api';

export const metadata: Metadata = { title: 'شرکت‌ها' };

type Search = { q?: string; program?: string; page?: string };

export default async function AdminCompaniesPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireModule('admin', 'admin.companies');
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1);
  const query = new URLSearchParams();
  for (const k of ['q', 'program'] as const) if (sp[k]) query.set(k, sp[k]!);
  if (page > 1) query.set('page', String(page));
  const data = await getAdminCompanies({ q: sp.q, program: sp.program, page }).catch(() => null);
  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">شرکت‌ها</h1>
        <p className="mt-1 text-muted">
          {data ? `${formatNumber(data.total)} شرکت. ` : ''}وضعیت هر شرکت در برنامه‌ها و کوچ‌هایی که به تیمش تگ شده‌اند.
        </p>
      </div>
      <AdminCompaniesTabs active="companies" />
      <Card className="min-w-0 overflow-hidden p-0">
        <CompanyFilters programs={data?.programs ?? []} />
        <div className="border-t border-border">
          {data ? (
            <CompanyList data={data} query={query} />
          ) : (
            <div role="alert" className="px-6 py-14 text-center">
              <div className="font-semibold text-text-strong">فهرست شرکت‌ها بارگذاری نشد</div>
              <p className="mt-1 text-sm text-muted">اتصال یا فیلترها را بررسی کنید و صفحه را دوباره باز کنید.</p>
              <Link href={COMPANIES_BASE} className={`${buttonVariants({ variant: 'secondary', size: 'sm' })} mt-4`}>بارگذاری دوباره</Link>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
