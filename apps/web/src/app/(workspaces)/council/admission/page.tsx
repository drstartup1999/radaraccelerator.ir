import type { CouncilFilter } from '@radar/contracts';
import { buttonVariants, Card } from '@radar/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ApplicantFilters } from '@/components/council/applicant-filters';
import { ApplicantList } from '@/components/council/applicant-list';
import { COUNCIL_ADMISSION } from '@/components/council/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { getCouncilAdmission } from '@/lib/server-api';

export const metadata: Metadata = { title: 'پذیرش و ارزیابی متقاضیان' };

type Search = { filter?: string; program?: string; q?: string };

export default async function CouncilAdmissionPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireModule('council', 'council.admission');
  const sp = await searchParams;
  const filter: CouncilFilter = sp.filter === 'waiting' || sp.filter === 'decided' ? sp.filter : 'todo';
  const data = await getCouncilAdmission({ filter: sp.filter, program: sp.program, q: sp.q }).catch(() => null);
  const filtered = !!(sp.q || (sp.program && sp.program !== 'all'));
  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">پذیرش و ارزیابی متقاضیان</h1>
        <p className="mt-1 max-w-3xl text-muted">متقاضیانی که همه‌ی مراحل پیش از شورا را گذرانده‌اند. هر عضو جداگانه ارزیابی می‌کند و نتیجه از میانگین امتیازها و آستانه‌های برنامه خودکار حساب می‌شود.</p>
      </div>
      <Card className="min-w-0 overflow-hidden p-0">
        {data ? <ApplicantFilters programs={data.programs} counts={data.counts} /> : null}
        <div className="border-t border-border">
          {data ? (
            <ApplicantList data={data} filter={filter} filtered={filtered} />
          ) : (
            <div role="alert" className="px-6 py-14 text-center">
              <div className="font-semibold text-text-strong">فهرست متقاضیان بارگذاری نشد</div>
              <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
              <Link href={COUNCIL_ADMISSION} className={`${buttonVariants({ variant: 'secondary', size: 'sm' })} mt-4`}>بارگذاری دوباره</Link>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
