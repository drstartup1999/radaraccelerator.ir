import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { ContentHeader } from '@/components/admin/content/bits';
import { BrandEditor } from '@/components/admin/content/brand-editor';
import { requireModule } from '@/components/workspace/workspace-route';
import { getAdminMessages, getBrandSettings } from '@/lib/server-api';

export const metadata: Metadata = { title: 'هویت بصری' };

export default async function BrandAdminPage() {
  const { me } = await requireModule('admin', 'admin.content');
  const [view, inbox] = await Promise.all([getBrandSettings().catch(() => null), getAdminMessages({}).catch(() => null)]);
  return (
    <div className="space-y-6">
      <ContentHeader title="وب‌سایت و محتوا" subtitle="نام، رنگ‌ها، قلم و لوگوهای همه‌ی بخش‌های رادار، یک‌جا." current="brand" newMessages={inbox?.counts.new} />
      {view ? (
        <BrandEditor view={view} canEdit={me.adminPermissions.includes('content.brand')} />
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">هویت بصری بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
