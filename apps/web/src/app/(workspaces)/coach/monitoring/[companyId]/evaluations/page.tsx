import { Alert, buttonVariants, Card, StatePanel } from '@radar/ui';
import { FileWarning, FolderKanban, GraduationCap, Users } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BackLink } from '@/components/admin/users/bits';
import { COACH_MONITORING, coachCompanyHref } from '@/components/coach/bits';
import { EvaluationList } from '@/components/project-evaluations/evaluation-list';
import { RequestEvaluationForm } from '@/components/project-evaluations/request-form';
import { MonitoringTabs } from '@/components/tasks/monitoring-tabs';
import { requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getCoachProjectEvaluations } from '@/lib/server-api';

export const metadata: Metadata = { title: 'ارزیابی پروژه' };

export default async function CoachEvaluationsPage({ params }: { params: Promise<{ companyId: string }> }) {
  await requireModule('coach', 'coach.monitoring');
  const { companyId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(companyId)) notFound();
  let view;
  try {
    view = await getCoachProjectEvaluations(companyId);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) notFound();
    view = null;
  }
  return (
    <div className="space-y-6">
      <BackLink href={COACH_MONITORING}>پایش و پیشرفت</BackLink>
      {view ? (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-2xl font-bold md:text-[28px]">{view.companyName}</h1>
              <p className="mt-1 text-muted">ارزیابی پروژه و عملکرد در «{view.programTitle}»</p>
            </div>
            <Link href={coachCompanyHref(companyId)} className={buttonVariants({ variant: 'secondary' })}>پرونده‌ی شرکت</Link>
          </div>
          <MonitoringTabs companyId={companyId} active="evaluations" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.1fr]">
            <div className="min-w-0 space-y-4">
              {view.graduated ? (
                <Alert tone="info" icon={<GraduationCap aria-hidden />} title="شرکت فارغ‌التحصیل شده است">سابقه‌ی ارزیابی‌ها می‌ماند؛ درخواست تازه ممکن نیست.</Alert>
              ) : !view.formReady ? (
                <Alert tone="warning" icon={<FileWarning aria-hidden />} title="فرم ارزیابی پروژه تعیین نشده است">مدیر برنامه باید فرم ارزیابی پروژه را تعیین کند تا بتوانید از شورا ارزیابی بخواهید.</Alert>
              ) : !view.councilReady ? (
                <Alert tone="warning" icon={<Users aria-hidden />} title="این برنامه عضو شورا ندارد">مدیر برنامه باید اعضای شورای راهبردی را به کادر برنامه اضافه کند.</Alert>
              ) : (
                <RequestEvaluationForm view={view} />
              )}
            </div>
            <Card className="min-w-0 overflow-hidden p-0">
              <h2 className="border-b border-border px-5 py-4 text-lg font-semibold">درخواست‌ها و نتیجه‌ها</h2>
              {view.evaluations.length ? (
                <EvaluationList rows={view.evaluations} viewer="coach" label="ارزیابی‌های پروژه‌ی این شرکت" showCompany={false} compact />
              ) : (
                <StatePanel className="py-12" icon={<FolderKanban aria-hidden />} title="هنوز ارزیابی‌ای درخواست نشده" description="پس از تکمیل هر نقطه‌ی عطف، از شورا ارزیابی بخواهید تا عملکرد شرکت در طول برنامه مقایسه‌پذیر شود." />
              )}
            </Card>
          </div>
        </>
      ) : (
        <Card role="alert" className="px-6 py-14 text-center">
          <div className="font-semibold text-text-strong">ارزیابی‌ها بارگذاری نشد</div>
          <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
        </Card>
      )}
    </div>
  );
}
