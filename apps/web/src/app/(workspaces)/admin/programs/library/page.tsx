import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { AdminProgramsTabs } from '@/components/learning/bits';
import { LibraryManager } from '@/components/learning/library-manager';
import { requireModule } from '@/components/workspace/workspace-route';
import { getLearningLibrary } from '@/lib/server-api';

export const metadata: Metadata = { title: 'کتابخانه‌ی منابع آموزشی' };

/** Admin › Programs & activities › educational library (Files spec §6, P-45). */
export default async function LibraryPage() {
  await requireModule('admin', 'admin.programs');
  const view = await getLearningLibrary().catch(() => null);
  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">برنامه‌ها و فعالیت‌ها</h1>
        <p className="mt-1 max-w-3xl text-muted">کتابخانه‌ی مشترک منابع آموزشی: هر فایل یک بار بارگذاری می‌شود و در هر تعداد درس استفاده می‌شود، بدون کپی.</p>
      </div>
      <AdminProgramsTabs active="library" />
      {view ? (
        <LibraryManager initial={view} />
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">کتابخانه بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
