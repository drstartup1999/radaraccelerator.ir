import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { CompanyProgram } from '@/components/company/program';
import { GatePage } from '@/components/workspace/gate-page';
import { companyNextStep, requireModule } from '@/components/workspace/workspace-route';
import { getCompanyLearning, getCompanyProgram } from '@/lib/server-api';

export const metadata: Metadata = { title: 'برنامه و آموزش' };

export default async function CompanyProgramPage() {
  const { item } = await requireModule('company', 'company.learning', ['active', 'archived', 'preview', 'locked']);
  if (item.state === 'locked') return <GatePage item={item} next={null} />;
  const [v, learning] = await Promise.all([getCompanyProgram().catch(() => null), getCompanyLearning().catch(() => null)]);
  const next = v?.state === 'preview' ? await companyNextStep() : null;
  return v ? (
    <CompanyProgram v={v} next={next} learning={learning} />
  ) : (
    <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">برنامه بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
  );
}
