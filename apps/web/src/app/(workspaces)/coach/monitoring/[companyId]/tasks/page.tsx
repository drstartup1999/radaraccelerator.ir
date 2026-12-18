import { buttonVariants, Card } from '@radar/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BackLink } from '@/components/admin/users/bits';
import { COACH_MONITORING, coachCompanyHref } from '@/components/coach/bits';
import { CoachTasksBoard } from '@/components/tasks/coach-tasks';
import { MonitoringTabs } from '@/components/tasks/monitoring-tabs';
import { requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getCoachTasks } from '@/lib/server-api';

export const metadata: Metadata = { title: 'وظایف شرکت' };

export default async function CoachTasksPage({ params }: { params: Promise<{ companyId: string }> }) {
  await requireModule('coach', 'coach.monitoring');
  const { companyId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(companyId)) notFound();
  let view;
  try {
    view = await getCoachTasks(companyId);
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
              <p className="mt-1 text-muted">وظایف در «{view.programTitle}»</p>
            </div>
            <Link href={coachCompanyHref(companyId)} className={buttonVariants({ variant: 'secondary' })}>پرونده‌ی شرکت</Link>
          </div>
          <MonitoringTabs companyId={companyId} active="tasks" awaiting={view.counts.submitted} />
          <CoachTasksBoard initial={view} />
        </>
      ) : (
        <Card role="alert" className="px-6 py-14 text-center">
          <div className="font-semibold text-text-strong">وظایف بارگذاری نشد</div>
          <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
        </Card>
      )}
    </div>
  );
}
