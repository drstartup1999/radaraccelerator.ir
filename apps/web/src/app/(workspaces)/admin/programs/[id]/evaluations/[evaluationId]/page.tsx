import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BackLink } from '@/components/admin/users/bits';
import { EvaluationAction } from '@/components/project-evaluations/actions';
import { ProjectEvaluationFile } from '@/components/project-evaluations/evaluation-file';
import { adminEvaluationsHref } from '@/components/project-evaluations/paths';
import { requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getAdminProjectEvaluation } from '@/lib/server-api';

export const metadata: Metadata = { title: 'پرونده‌ی ارزیابی پروژه' };

export default async function AdminProjectEvaluationPage({ params }: { params: Promise<{ id: string; evaluationId: string }> }) {
  await requireModule('admin', 'admin.programs');
  const { id, evaluationId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f-]{36}$/i.test(evaluationId)) notFound();
  let d;
  try {
    d = await getAdminProjectEvaluation(id, evaluationId);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) notFound();
    d = null;
  }
  const endpoint = `/admin/programs/${id}/evaluations/${evaluationId}`;
  return (
    <div className="space-y-6">
      <BackLink href={adminEvaluationsHref(id)}>ارزیابی پروژه و عملکرد</BackLink>
      {d ? (
        <ProjectEvaluationFile
          d={d}
          viewer="admin"
          actions={
            d.canClose || d.canCancel ? (
              <>
                <p className="text-sm leading-7 text-muted">
                  {d.canClose ? 'اگر عضوی نمی‌تواند ارزیابی کند، ارزیابی را با همین ارزیابی‌های ثبت‌شده ببندید تا نتیجه حساب شود.' : 'تا عضوی ارزیابی را ثبت نکرده، درخواست را می‌شود لغو کرد.'}
                </p>
                {d.canClose ? <EvaluationAction kind="close" endpoint={endpoint} updatedAt={d.updatedAt} /> : null}
                {d.canCancel ? <EvaluationAction kind="cancel" endpoint={endpoint} updatedAt={d.updatedAt} /> : null}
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
