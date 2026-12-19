import { buttonVariants, Card } from '@radar/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { COACH_COMPANIES } from '@/components/coach/bits';
import { CoachCompanyFilters } from '@/components/coach/company-filters';
import { CoachCompanyList } from '@/components/coach/company-list';
import { CompaniesTabs } from '@/components/crm/pages';
import { requireModule } from '@/components/workspace/workspace-route';
import { formatNumber } from '@/lib/format';
import { getCoachCompanies } from '@/lib/server-api';

export const metadata: Metadata = { title: 'شرکت‌ها و پروفایل‌ها' };

type Search = { q?: string; status?: string; program?: string; mine?: string; sort?: string; page?: string };

export default async function CoachCompaniesPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireModule('coach', 'coach.companies');
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1);
  const query = new URLSearchParams();
  for (const k of ['q', 'status', 'program', 'mine', 'sort'] as const) if (sp[k]) query.set(k, sp[k]!);
  if (page > 1) query.set('page', String(page));
  const data = await getCoachCompanies({ q: sp.q, status: sp.status, program: sp.program, mine: sp.mine, sort: sp.sort, page }).catch(() => null);
  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">شرکت‌ها و پروفایل‌ها</h1>
        <p className="mt-1 text-muted">{data ? `${formatNumber(data.total)} شرکت. ` : ''}همه‌ی شرکت‌های برنامه‌های شما از ارسال درخواست به بعد.</p>
      </div>
      <CompaniesTabs ws="coach" active="companies" />
      <Card className="min-w-0 overflow-hidden p-0">
        {data ? <CoachCompanyFilters programs={data.programs} counts={data.counts} /> : null}
        <div className="border-t border-border">
          {data ? (
            <CoachCompanyList data={data} query={query} />
          ) : (
            <div role="alert" className="px-6 py-14 text-center">
              <div className="font-semibold text-text-strong">فهرست شرکت‌ها بارگذاری نشد</div>
              <p className="mt-1 text-sm text-muted">اتصال یا فیلترها را بررسی کنید و صفحه را دوباره باز کنید.</p>
              <Link href={COACH_COMPANIES} className={`${buttonVariants({ variant: 'secondary', size: 'sm' })} mt-4`}>بارگذاری دوباره</Link>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
