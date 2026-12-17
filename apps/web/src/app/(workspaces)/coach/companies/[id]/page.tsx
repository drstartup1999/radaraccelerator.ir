import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CoachCompanyOverview } from '@/components/coach/company-overview';
import { requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getCoachCompany } from '@/lib/server-api';

export const metadata: Metadata = { title: 'نمای کلی شرکت' };

export default async function CoachCompanyPage({ params }: { params: Promise<{ id: string }> }) {
  await requireModule('coach', 'coach.companies');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  try {
    return <CoachCompanyOverview c={await getCoachCompany(id)} />;
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) notFound();
    return (
      <Card role="alert" className="px-6 py-14 text-center">
        <div className="font-semibold text-text-strong">اطلاعات شرکت بارگذاری نشد</div>
        <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
      </Card>
    );
  }
}
