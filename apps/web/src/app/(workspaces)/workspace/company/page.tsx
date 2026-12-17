import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { CompanyHeader } from '@/components/company/bits';
import { ProfileEditor } from '@/components/company/profile-editor';
import { requireModule } from '@/components/workspace/workspace-route';
import { getCompanyProfile, getCompanyTeam } from '@/lib/server-api';

export const metadata: Metadata = { title: 'پروفایل شرکت' };

export default async function CompanyProfilePage() {
  await requireModule('company', 'company.profile', ['active', 'limited']);
  const [view, team] = await Promise.all([getCompanyProfile().catch(() => null), getCompanyTeam().catch(() => null)]);
  return (
    <div className="space-y-6">
      <CompanyHeader title="پروفایل شرکت و درخواست" subtitle="اطلاعات شرکت که در همه‌ی بخش‌های رادار یک‌جا استفاده می‌شود." current="profile" />
      {view ? (
        <ProfileEditor view={view} members={team?.members ?? []} />
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">پروفایل بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
