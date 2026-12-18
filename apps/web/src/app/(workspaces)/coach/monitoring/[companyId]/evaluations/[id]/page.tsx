import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BackLink } from '@/components/admin/users/bits';
import { EvaluationAction } from '@/components/project-evaluations/actions';
import { ProjectEvaluationFile } from '@/components/project-evaluations/evaluation-file';
import { coachEvaluationsHref } from '@/components/project-evaluations/paths';
import { requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getCoachProjectEvaluation } from '@/lib/server-api';

export const metadata: Metadata = { title: 'پرونده‌ی ارزیابی پروژه' };

export default async function CoachEvaluationPage({ params }: { params: Promise<{ companyId: string; id: string }> }) {
  await requireModule('coach', 'coach.monitoring');
  const { companyId, id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(companyId) || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  let d;
  try {
    d = await getCoachProjectEvaluation(companyId, id);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) notFound();
    d = null;
  }
  return (
    <div className="space-y-6">
      <BackLink href={coachEvaluationsHref(companyId)}>{d ? `ارزیابی‌های ${d.company.name}` : 'ارزیابی پروژه'}</BackLink>
      {d ? (
        <ProjectEvaluationFile
          d={d}
          viewer="coach"
          actions={
            d.canCancel ? (
              <>
                <p className="text-sm leading-7 text-muted">تا عضوی از شورا ارزیابی را ثبت نکرده، می‌توانید درخواست را لغو کنید.</p>
                <EvaluationAction kind="cancel" endpoint={`/coach/monitoring/${companyId}/evaluations/${id}`} updatedAt={d.updatedAt} />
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
