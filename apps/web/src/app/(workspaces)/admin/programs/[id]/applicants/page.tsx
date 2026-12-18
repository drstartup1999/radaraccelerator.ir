import { APPLICANT_FILTERS, COUNCIL_OUTCOME_LABELS, COUNCIL_OUTCOMES, type ApplicantFilter } from '@radar/contracts';
import { buttonVariants, Card } from '@radar/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { applicantsHref } from '@/components/admin/admission/bits';
import { ApplicantFilters } from '@/components/admin/admission/filters';
import { ApplicantTable } from '@/components/admin/admission/list';
import { PROGRAMS_BASE } from '@/components/admin/programs/bits';
import { BackLink } from '@/components/admin/users/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { toPersianDigits } from '@/lib/format';
import { ApiError, getProgramApplicants } from '@/lib/server-api';

export const metadata: Metadata = { title: 'متقاضیان برنامه' };

type Search = { filter?: string; q?: string };

export default async function ProgramApplicantsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  await requireModule('admin', 'admin.programs');
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const filter: ApplicantFilter = (APPLICANT_FILTERS as readonly string[]).includes(sp.filter ?? '') ? (sp.filter as ApplicantFilter) : 'action';
  let data;
  try {
    data = await getProgramApplicants(id, { filter: sp.filter, q: sp.q });
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    data = null;
  }
  const announced = data ? COUNCIL_OUTCOMES.filter((o) => data.outcomes[o]) : [];
  return (
    <div className="space-y-6">
      <BackLink href={data ? `${PROGRAMS_BASE}/${id}` : PROGRAMS_BASE}>{data ? data.program.title : 'برنامه‌ها و فعالیت‌ها'}</BackLink>
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">متقاضیان و نتیجه‌ی پذیرش</h1>
        <p className="mt-1 max-w-3xl text-muted">
          ارزیابی‌ها با کوچ‌ها، منتور، ارزیاب و شورای برنامه است. شما متقاضیان زیر حد نصاب را تعیین تکلیف می‌کنید و نتیجه‌ی حساب‌شده‌ی شورا را به شرکت اعلام می‌کنید.
        </p>
        {announced.length ? (
          <p className="mt-2 text-sm text-muted">
            اعلام‌شده: {announced.map((o) => `${COUNCIL_OUTCOME_LABELS[o]} ${toPersianDigits(String(data!.outcomes[o]))}`).join(' · ')}
          </p>
        ) : null}
      </div>
      <Card className="min-w-0 overflow-hidden p-0">
        {data ? <ApplicantFilters counts={data.counts} /> : null}
        <div className="border-t border-border">
          {data ? (
            <ApplicantTable data={data} filter={filter} filtered={!!sp.q} />
          ) : (
            <div role="alert" className="px-6 py-14 text-center">
              <div className="font-semibold text-text-strong">فهرست متقاضیان بارگذاری نشد</div>
              <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
              <Link href={applicantsHref(id)} className={`${buttonVariants({ variant: 'secondary', size: 'sm' })} mt-4`}>بارگذاری دوباره</Link>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
