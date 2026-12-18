import { Card, StatePanel } from '@radar/ui';
import { FolderKanban } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PROGRAMS_BASE } from '@/components/admin/programs/bits';
import { BackLink } from '@/components/admin/users/bits';
import { EvaluationList } from '@/components/project-evaluations/evaluation-list';
import { ProjectFormPicker } from '@/components/project-evaluations/form-picker';
import { requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getProgramProjectEvaluations } from '@/lib/server-api';

export const metadata: Metadata = { title: 'ارزیابی پروژه و عملکرد' };

export default async function ProgramEvaluationsPage({ params }: { params: Promise<{ id: string }> }) {
  await requireModule('admin', 'admin.programs');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  let view;
  try {
    view = await getProgramProjectEvaluations(id);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    view = null;
  }
  return (
    <div className="space-y-6">
      <BackLink href={view ? `${PROGRAMS_BASE}/${id}` : PROGRAMS_BASE}>{view ? view.programTitle : 'برنامه‌ها و فعالیت‌ها'}</BackLink>
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">ارزیابی پروژه و عملکرد</h1>
        <p className="mt-1 max-w-3xl text-muted">کوچ‌ها پس از تکمیل یک نقطه‌ی عطف یا پروژه از شورای راهبردی ارزیابی می‌خواهند. هر عضو جداگانه ارزیابی می‌کند و میانگین هر معیار و امتیاز کل خودکار حساب می‌شود. شرکت‌ها این ارزیابی‌ها را نمی‌بینند.</p>
      </div>
      {view ? (
        <>
          <ProjectFormPicker view={view} />
          <Card className="min-w-0 overflow-hidden p-0">
            <h2 className="border-b border-border px-5 py-4 text-lg font-semibold">درخواست‌ها</h2>
            {view.evaluations.length ? (
              <EvaluationList rows={view.evaluations} viewer="admin" label="درخواست‌های ارزیابی پروژه" />
            ) : (
              <StatePanel className="py-12" icon={<FolderKanban aria-hidden />} title="هنوز درخواستی نیامده است" description="درخواست‌های کوچ‌ها برای ارزیابی پروژه‌ها این‌جا با وضعیت و امتیاز کل دیده می‌شود." />
            )}
          </Card>
        </>
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">ارزیابی‌ها بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
