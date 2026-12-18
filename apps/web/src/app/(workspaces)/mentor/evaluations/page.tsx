import type { MentorEvaluationFilter } from '@radar/contracts';
import { buttonVariants, Card } from '@radar/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { MENTOR_EVALUATIONS } from '@/components/mentor/bits';
import { EvaluationFilters } from '@/components/mentor/evaluation-filters';
import { EvaluationList } from '@/components/mentor/evaluation-list';
import { requireModule } from '@/components/workspace/workspace-route';
import { getMentorEvaluations } from '@/lib/server-api';

export const metadata: Metadata = { title: 'ارزیابی‌ها و گزارش‌ها' };

type Search = { filter?: string; program?: string; q?: string };

export default async function MentorEvaluationsPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireModule('mentor', 'mentor.evaluations');
  const sp = await searchParams;
  const filter: MentorEvaluationFilter = sp.filter === 'done' ? 'done' : 'todo';
  const data = await getMentorEvaluations({ filter: sp.filter, program: sp.program, q: sp.q }).catch(() => null);
  const filtered = !!(sp.q || (sp.program && sp.program !== 'all'));
  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">ارزیابی‌ها و گزارش‌ها</h1>
        <p className="mt-1 max-w-3xl text-muted">مرحله‌هایی از پذیرش که مدیر به نقش شما سپرده است، مثل ارزیابی دانش کسب‌وکار یا زبان. ارزیابی ثبت‌شده تغییر نمی‌کند و شرکت امتیاز و متن آن را نمی‌بیند.</p>
      </div>
      <Card className="min-w-0 overflow-hidden p-0">
        {data ? <EvaluationFilters programs={data.programs} counts={data.counts} /> : null}
        <div className="border-t border-border">
          {data ? (
            <EvaluationList data={data} filter={filter} filtered={filtered} />
          ) : (
            <div role="alert" className="px-6 py-14 text-center">
              <div className="font-semibold text-text-strong">فهرست ارزیابی‌ها بارگذاری نشد</div>
              <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
              <Link href={MENTOR_EVALUATIONS} className={`${buttonVariants({ variant: 'secondary', size: 'sm' })} mt-4`}>بارگذاری دوباره</Link>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
