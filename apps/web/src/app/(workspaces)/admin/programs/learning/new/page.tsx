import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { BackLink } from '@/components/admin/users/bits';
import { CourseInfoForm } from '@/components/learning/course-editor';
import { ADMIN_COURSES } from '@/components/learning/paths';
import { requireModule } from '@/components/workspace/workspace-route';
import { getAdminCourses } from '@/lib/server-api';

export const metadata: Metadata = { title: 'دوره‌ی جدید' };

export default async function NewCoursePage() {
  const { me } = await requireModule('admin', 'admin.programs');
  if (!me.adminPermissions.includes('programs.manage')) redirect(ADMIN_COURSES);
  const data = await getAdminCourses().catch(() => null);
  const programs = data?.programs ?? [];
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <BackLink href={ADMIN_COURSES}>دوره‌های آموزشی</BackLink>
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">دوره‌ی جدید</h1>
        <p className="mt-1 text-muted">بعد از ساختن دوره، درس‌ها، ویدئو و منابع آن را اضافه می‌کنید. دوره تا وقتی منتشر نشود برای شرکت‌ها دیده نمی‌شود.</p>
      </div>
      <CourseInfoForm view={null} programs={programs} />
    </div>
  );
}
