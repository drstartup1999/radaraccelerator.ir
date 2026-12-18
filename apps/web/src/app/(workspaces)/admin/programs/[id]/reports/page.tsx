import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PROGRAMS_BASE } from '@/components/admin/programs/bits';
import { ProgramReportsEditor } from '@/components/admin/roadmap/program-reports';
import { BackLink } from '@/components/admin/users/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getProgramReports } from '@/lib/server-api';

export const metadata: Metadata = { title: 'گزارش‌های دوره‌ای' };

export default async function ProgramReportsPage({ params }: { params: Promise<{ id: string }> }) {
  await requireModule('admin', 'admin.programs');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  let view;
  try {
    view = await getProgramReports(id);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    view = null;
  }
  return (
    <div className="space-y-6">
      <BackLink href={view ? `${PROGRAMS_BASE}/${id}` : PROGRAMS_BASE}>{view ? view.programTitle : 'برنامه‌ها و فعالیت‌ها'}</BackLink>
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">گزارش‌های دوره‌ای</h1>
        <p className="mt-1 max-w-3xl text-muted">گزارش‌هایی که شرکت‌های پذیرفته‌شده در هر دوره می‌فرستند: فرم گزارش، ارسال‌کننده، مهلت‌ها و یادآورها. کوچ‌ها گزارش‌ها را بررسی می‌کنند و بازخورد می‌دهند.</p>
      </div>
      {view ? (
        <ProgramReportsEditor initial={view} />
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">گزارش‌ها بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
