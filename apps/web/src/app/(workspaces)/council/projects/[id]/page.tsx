import { Alert, buttonVariants, Card } from '@radar/ui';
import { CheckCircle2 } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BackLink } from '@/components/admin/users/bits';
import { StartReviewButton } from '@/components/project-evaluations/actions';
import { ProjectEvaluationFile } from '@/components/project-evaluations/evaluation-file';
import { COUNCIL_PROJECTS, councilReviewHref } from '@/components/project-evaluations/paths';
import { requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getCouncilProject } from '@/lib/server-api';

export const metadata: Metadata = { title: 'پرونده‌ی ارزیابی پروژه' };

export default async function CouncilProjectPage({ params }: { params: Promise<{ id: string }> }) {
  await requireModule('council', 'council.projects');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  let d;
  try {
    d = await getCouncilProject(id);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) notFound();
    d = null;
  }
  const mine = d?.myReview;
  return (
    <div className="space-y-6">
      <BackLink href={COUNCIL_PROJECTS}>ارزیابی پروژه و عملکرد</BackLink>
      {d ? (
        <ProjectEvaluationFile
          d={d}
          viewer="council"
          actions={
            mine?.state === 'submitted' ? (
              <>
                <Alert tone="success" icon={<CheckCircle2 aria-hidden />} title="ارزیابی شما ثبت شد">{d.result ? 'نتیجه حساب شده است.' : 'نتیجه پس از ثبت ارزیابی همه‌ی اعضا حساب می‌شود.'}</Alert>
                <Link href={councilReviewHref(mine.id)} className={`${buttonVariants({ variant: 'secondary' })} w-full`}>دیدن ارزیابی من</Link>
              </>
            ) : d.canReview ? (
              <>
                <p className="text-sm leading-7 text-muted">پرونده را بخوانید و با فرم ارزیابی برنامه، جداگانه امتیاز دهید. اعضای دیگر امتیاز شما را تا حساب شدن نتیجه نمی‌بینند.</p>
                <StartReviewButton evaluationId={d.id} continuing={mine?.state === 'draft'} />
              </>
            ) : undefined
          }
        />
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">پرونده بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
