import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { ApplicationScreen } from '@/components/company/application';
import { CompanyHeader } from '@/components/company/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { getCompanyApplication } from '@/lib/server-api';

export const metadata: Metadata = { title: 'درخواست پذیرش' };

export default async function CompanyApplicationPage() {
  await requireModule('company', 'company.profile', ['active', 'limited']);
  const page = await getCompanyApplication().catch(() => null);
  const subtitle =
    page?.current?.status === 'draft'
      ? 'فرم را بخش‌به‌بخش پر کنید؛ پاسخ‌ها خودکار ذخیره می‌شود.'
      : page?.current?.status === 'submitted'
        ? 'درخواست ارسال‌شده و مراحل پذیرش.'
        : 'برای برنامه‌ای که در حال ثبت‌نام است درخواست بدهید.';
  return (
    <div className="space-y-6">
      <CompanyHeader title="پروفایل شرکت و درخواست" subtitle={subtitle} current="application" />
      {page ? (
        <ApplicationScreen page={page} />
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">درخواست بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
