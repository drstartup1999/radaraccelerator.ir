import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { CompanyHeader } from '@/components/company/bits';
import { TeamManager } from '@/components/company/team-manager';
import { requireModule } from '@/components/workspace/workspace-route';
import { getCompanyTeam } from '@/lib/server-api';

export const metadata: Metadata = { title: 'اعضای تیم' };

export default async function CompanyTeamPage() {
  await requireModule('company', 'company.profile', ['active', 'limited']);
  const team = await getCompanyTeam().catch(() => null);
  return (
    <div className="space-y-6">
      <CompanyHeader title="پروفایل شرکت و درخواست" subtitle="هم‌تیمی‌ها و نقش هر کدام در کار شرکت." current="team" />
      {team ? (
        <TeamManager team={team} />
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">اعضای تیم بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
