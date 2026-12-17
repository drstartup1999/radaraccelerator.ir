import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { ContentHeader } from '@/components/admin/content/bits';
import { ResourceManager } from '@/components/admin/content/resource-manager';
import { requireModule } from '@/components/workspace/workspace-route';
import { getAdminMessages, getAdminResources } from '@/lib/server-api';

export const metadata: Metadata = { title: 'منابع' };

export default async function ResourcesAdminPage() {
  const { me } = await requireModule('admin', 'admin.content');
  const [items, inbox] = await Promise.all([getAdminResources().catch(() => null), getAdminMessages({}).catch(() => null)]);
  return (
    <div className="space-y-6">
      <ContentHeader title="وب‌سایت و محتوا" subtitle="منابع عمومی صفحه‌ی «منابع و محتوا»: راهنما، مقاله، ویدیو و پیوند." current="resources" newMessages={inbox?.counts.new} />
      {items ? (
        <ResourceManager initial={items} canManage={me.adminPermissions.includes('content.manage')} />
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">منابع بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
