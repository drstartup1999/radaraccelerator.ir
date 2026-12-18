import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BackLink } from '@/components/admin/users/bits';
import { CourseEditor } from '@/components/learning/course-editor';
import { ADMIN_COURSES } from '@/components/learning/paths';
import { requireModule } from '@/components/workspace/workspace-route';
import { getAdminCourse } from '@/lib/server-api';

export const metadata: Metadata = { title: 'دوره‌ی آموزشی' };

export default async function AdminCoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  await requireModule('admin', 'admin.programs');
  const { courseId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(courseId)) notFound();
  let view;
  try {
    view = await getAdminCourse(courseId);
  } catch {
    view = undefined;
  }
  if (view === null) notFound();
  return (
    <div className="space-y-6">
      <BackLink href={ADMIN_COURSES}>دوره‌های آموزشی</BackLink>
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">{view ? view.title : 'دوره‌ی آموزشی'}</h1>
        <p className="mt-1 max-w-3xl text-muted">اطلاعات دوره، برنامه‌هایی که آن را دارند و درس‌ها با متن، ویدئو و منابع کتابخانه.</p>
      </div>
      {view ? (
        <CourseEditor initial={view} />
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">دوره بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
