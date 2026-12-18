import { PROJECT_EVALUATION_FILTER_LABELS, PROJECT_EVALUATION_FILTERS, type ProjectEvaluationFilter } from '@radar/contracts';
import { buttonVariants, Card, StatePanel } from '@radar/ui';
import { FolderKanban, SearchX } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ApplicantFilters } from '@/components/council/applicant-filters';
import { EvaluationList } from '@/components/project-evaluations/evaluation-list';
import { COUNCIL_PROJECTS } from '@/components/project-evaluations/paths';
import { requireModule } from '@/components/workspace/workspace-route';
import { getCouncilProjects } from '@/lib/server-api';

export const metadata: Metadata = { title: 'ارزیابی پروژه و عملکرد' };

type Search = { filter?: string; program?: string; q?: string };
const EMPTY: Record<ProjectEvaluationFilter, [string, string]> = {
  todo: ['ارزیابی‌ای منتظر شما نیست', 'وقتی کوچی پس از تکمیل نقطه‌ی عطف یا پروژه ارزیابی بخواهد، پرونده این‌جا می‌آید.'],
  waiting: ['پرونده‌ای منتظر اعضای دیگر نیست', 'پرونده‌هایی که ارزیابی خودتان را ثبت کرده‌اید و منتظر بقیه‌ی اعضا هستند این‌جا می‌مانند.'],
  done: ['هنوز نتیجه‌ای حساب نشده', 'وقتی همه‌ی اعضا ارزیابی را ثبت کنند، میانگین معیارها و امتیاز کل خودکار حساب می‌شود.'],
};

export default async function CouncilProjectsPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireModule('council', 'council.projects');
  const sp = await searchParams;
  const filter: ProjectEvaluationFilter = sp.filter === 'waiting' || sp.filter === 'done' ? sp.filter : 'todo';
  const program = sp.program && sp.program !== 'all' ? sp.program : undefined;
  const data = await getCouncilProjects({ filter, program, q: sp.q }).catch(() => null);
  const filtered = !!(sp.q || program);
  const [title, description] = data && !data.programs.length ? ['هنوز عضو شورای برنامه‌ای نیستید', 'مدیر برنامه شما را به کادر برنامه اضافه می‌کند.'] : EMPTY[filter];
  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">ارزیابی پروژه و عملکرد</h1>
        <p className="mt-1 max-w-3xl text-muted">پروژه‌ها و نقاط عطفی که کوچ‌ها پس از تکمیل برای ارزیابی فرستاده‌اند. هر عضو جداگانه ارزیابی می‌کند؛ میانگین هر معیار و امتیاز کل خودکار حساب می‌شود و برای مقایسه در سابقه می‌ماند.</p>
      </div>
      <Card className="min-w-0 overflow-hidden p-0">
        {data ? <ApplicantFilters programs={data.programs} counts={data.counts} tabs={PROJECT_EVALUATION_FILTERS} labels={PROJECT_EVALUATION_FILTER_LABELS} /> : null}
        <div className="border-t border-border">
          {!data ? (
            <div role="alert" className="px-6 py-14 text-center">
              <div className="font-semibold text-text-strong">فهرست ارزیابی‌ها بارگذاری نشد</div>
              <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
              <Link href={COUNCIL_PROJECTS} className={`${buttonVariants({ variant: 'secondary', size: 'sm' })} mt-4`}>بارگذاری دوباره</Link>
            </div>
          ) : data.rows.length ? (
            <EvaluationList rows={data.rows} viewer="council" label="پروژه‌های در انتظار ارزیابی" />
          ) : (
            <StatePanel
              className="py-14"
              icon={filtered ? <SearchX aria-hidden /> : <FolderKanban aria-hidden />}
              title={filtered ? 'پرونده‌ای با این مشخصات نیست' : title}
              description={filtered ? 'جست‌وجو یا برنامه را تغییر دهید.' : description}
              action={filtered ? <Link href={filter === 'todo' ? COUNCIL_PROJECTS : `${COUNCIL_PROJECTS}?filter=${filter}`} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>پاک کردن فیلترها</Link> : undefined}
            />
          )}
        </div>
      </Card>
    </div>
  );
}
