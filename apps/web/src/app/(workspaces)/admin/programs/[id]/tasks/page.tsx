import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PROGRAMS_BASE } from '@/components/admin/programs/bits';
import { ProgramTasksEditor } from '@/components/admin/roadmap/program-tasks';
import { BackLink } from '@/components/admin/users/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getProgramTasks } from '@/lib/server-api';

export const metadata: Metadata = { title: 'وظایف برنامه' };

export default async function ProgramTasksPage({ params }: { params: Promise<{ id: string }> }) {
  await requireModule('admin', 'admin.programs');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  let view;
  try {
    view = await getProgramTasks(id);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    view = null;
  }
  return (
    <div className="space-y-6">
      <BackLink href={view ? `${PROGRAMS_BASE}/${id}` : PROGRAMS_BASE}>{view ? view.programTitle : 'برنامه‌ها و فعالیت‌ها'}</BackLink>
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">وظایف برنامه</h1>
        <p className="mt-1 max-w-3xl text-muted">وظایف از پیش تعریف‌شده‌ی برنامه: شرح، تحویلی‌ها و اولویت. کوچ‌ها آن‌ها را با مهلت و مسئول به هر شرکت محول می‌کنند، تحویل‌ها را بررسی می‌کنند و بازخورد می‌دهند.</p>
      </div>
      {view ? (
        <ProgramTasksEditor initial={view} />
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">وظایف بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
