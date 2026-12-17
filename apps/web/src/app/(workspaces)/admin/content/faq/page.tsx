import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { ContentHeader } from '@/components/admin/content/bits';
import { FaqManager } from '@/components/admin/content/faq-manager';
import { requireModule } from '@/components/workspace/workspace-route';
import { getAdminFaq, getAdminMessages } from '@/lib/server-api';

export const metadata: Metadata = { title: 'سؤالات متداول' };

export default async function FaqAdminPage() {
  const { me } = await requireModule('admin', 'admin.content');
  const [items, inbox] = await Promise.all([getAdminFaq().catch(() => null), getAdminMessages({}).catch(() => null)]);
  return (
    <div className="space-y-6">
      <ContentHeader title="وب‌سایت و محتوا" subtitle="پرسش‌های صفحه‌ی سؤالات متداول و صفحه‌ی خانه، به همین ترتیب." current="faq" newMessages={inbox?.counts.new} />
      {items ? (
        <FaqManager initial={items} canManage={me.adminPermissions.includes('content.manage')} />
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">سؤالات بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
