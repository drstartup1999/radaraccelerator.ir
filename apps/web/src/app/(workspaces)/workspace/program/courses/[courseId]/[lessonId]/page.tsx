import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { BackLink } from '@/components/admin/users/bits';
import { LessonView } from '@/components/learning/lesson-view';
import { COMPANY_PROGRAM, companyCourseHref } from '@/components/learning/paths';
import { requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getCompanyLesson } from '@/lib/server-api';

export const metadata: Metadata = { title: 'درس' };

const UUID = /^[0-9a-f-]{36}$/i;

export default async function CompanyLessonPage({ params }: { params: Promise<{ courseId: string; lessonId: string }> }) {
  const { item } = await requireModule('company', 'company.learning', ['active', 'archived', 'preview', 'locked']);
  // Preview companies may still open a course they bought (P-57); the API answers 403 for the rest.
  if (item.state === 'locked') redirect(COMPANY_PROGRAM);
  const { courseId, lessonId } = await params;
  if (!UUID.test(courseId) || !UUID.test(lessonId)) notFound();
  let v;
  let closed = false;
  try {
    v = await getCompanyLesson(courseId, lessonId);
  } catch (e) {
    v = undefined;
    closed = e instanceof ApiError && e.status === 403;
  }
  if (closed) redirect(COMPANY_PROGRAM);
  if (v === null) notFound();
  return (
    <div className="space-y-6">
      <BackLink href={companyCourseHref(courseId)}>{v ? v.course.title : 'دوره'}</BackLink>
      <h1 className="text-2xl font-bold md:text-[28px]">{v ? v.lesson.title : 'درس'}</h1>
      {v ? (
        <LessonView key={`${v.lesson.id}-${v.done ? 1 : 0}`} initial={v} />
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">درس بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
