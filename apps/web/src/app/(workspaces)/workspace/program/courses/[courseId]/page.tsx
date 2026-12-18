import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { BackLink } from '@/components/admin/users/bits';
import { CompanyCourse } from '@/components/learning/company-learning';
import { COMPANY_PROGRAM } from '@/components/learning/paths';
import { requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getCompanyCourse } from '@/lib/server-api';

export const metadata: Metadata = { title: 'دوره‌ی آموزشی' };

export default async function CompanyCoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  const { item } = await requireModule('company', 'company.learning', ['active', 'archived', 'preview', 'locked']);
  // Preview companies may still open a course they bought (P-57); the API answers 403 for the rest.
  if (item.state === 'locked') redirect(COMPANY_PROGRAM);
  const { courseId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(courseId)) notFound();
  let v;
  let closed = false;
  try {
    v = await getCompanyCourse(courseId);
  } catch (e) {
    v = undefined;
    closed = e instanceof ApiError && e.status === 403;
  }
  if (closed) redirect(COMPANY_PROGRAM);
  if (v === null) notFound();
  return (
    <div className="space-y-6">
      <BackLink href={COMPANY_PROGRAM}>برنامه و آموزش</BackLink>
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">{v ? v.course.title : 'دوره‌ی آموزشی'}</h1>
        {v?.programTitle ? <p className="mt-1 text-muted">{v.programTitle}</p> : null}
      </div>
      {v ? (
        <CompanyCourse v={v} />
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">دوره بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
