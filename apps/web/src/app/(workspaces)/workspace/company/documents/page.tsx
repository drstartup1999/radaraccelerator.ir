import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { CompanyHeader } from '@/components/company/bits';
import { DocumentsScreen } from '@/components/company/documents';
import { requireModule } from '@/components/workspace/workspace-route';
import { getCompanyDocuments } from '@/lib/server-api';

export const metadata: Metadata = { title: 'مدارک شرکت' };

export default async function CompanyDocumentsPage() {
  await requireModule('company', 'company.profile', ['active', 'limited']);
  const view = await getCompanyDocuments().catch(() => null);
  return (
    <div className="space-y-6">
      <CompanyHeader title="پروفایل شرکت و درخواست" subtitle="مدارک شرکت و فایل‌های درخواست پذیرش، یک‌جا." current="documents" />
      {view ? (
        <DocumentsScreen initial={view} />
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">مدارک بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
