import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BackLink } from '@/components/admin/users/bits';
import { coachTasksHref } from '@/components/tasks/paths';
import { CoachTaskPanel } from '@/components/tasks/coach-tasks';
import { requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getCoachTask, getCoachTasks } from '@/lib/server-api';

export const metadata: Metadata = { title: 'وظیفه' };

export default async function CoachTaskPage({ params }: { params: Promise<{ companyId: string; taskId: string }> }) {
  await requireModule('coach', 'coach.monitoring');
  const { companyId, taskId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(companyId) || !/^[0-9a-f-]{36}$/i.test(taskId)) notFound();
  let view;
  let board;
  try {
    [view, board] = await Promise.all([getCoachTask(companyId, taskId), getCoachTasks(companyId)]);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) notFound();
    view = null;
  }
  return (
    <div className="space-y-6">
      <BackLink href={coachTasksHref(companyId)}>{view ? `وظایف ${view.companyName}` : 'وظایف شرکت'}</BackLink>
      {view && board ? (
        <>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold md:text-[28px]">{view.title}</h1>
            <p className="mt-1 text-muted">{view.companyName} · {view.programTitle}</p>
          </div>
          <CoachTaskPanel key={view.updatedAt} initial={view} programTasks={board.programTasks} />
        </>
      ) : (
        <Card role="alert" className="px-6 py-14 text-center">
          <div className="font-semibold text-text-strong">وظیفه بارگذاری نشد</div>
          <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
        </Card>
      )}
    </div>
  );
}
