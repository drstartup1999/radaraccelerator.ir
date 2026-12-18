import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ApplicantDetail } from '@/components/admin/admission/applicant-detail';
import { applicantsHref } from '@/components/admin/admission/bits';
import { BackLink } from '@/components/admin/users/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getProgramApplicant } from '@/lib/server-api';

export const metadata: Metadata = { title: 'پرونده‌ی متقاضی' };

const UUID = /^[0-9a-f-]{36}$/i;

export default async function ProgramApplicantPage({ params }: { params: Promise<{ id: string; applicationId: string }> }) {
  await requireModule('admin', 'admin.programs');
  const { id, applicationId } = await params;
  if (!UUID.test(id) || !UUID.test(applicationId)) notFound();
  let d;
  try {
    d = await getProgramApplicant(id, applicationId);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) notFound();
    return (
      <div className="space-y-6">
        <BackLink href={applicantsHref(id)}>متقاضیان و نتیجه‌ی پذیرش</BackLink>
        <Card role="alert" className="px-6 py-14 text-center">
          <div className="font-semibold text-text-strong">پرونده بارگذاری نشد</div>
          <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
        </Card>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <BackLink href={`${applicantsHref(id)}${d.standing === 'announced' ? '?filter=announced' : ''}`}>متقاضیان و نتیجه‌ی پذیرش</BackLink>
      <ApplicantDetail d={d} />
    </div>
  );
}
