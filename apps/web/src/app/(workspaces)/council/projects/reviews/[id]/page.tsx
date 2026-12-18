import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProjectReviewEditor } from '@/components/project-evaluations/review-editor';
import { requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getCouncilProjectReview } from '@/lib/server-api';

export const metadata: Metadata = { title: 'ارزیابی پروژه' };

export default async function CouncilProjectReviewPage({ params }: { params: Promise<{ id: string }> }) {
  await requireModule('council', 'council.projects');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  try {
    const r = await getCouncilProjectReview(id);
    return <ProjectReviewEditor key={`${r.id}-${r.status}`} r={r} />;
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400 || e.status === 403)) notFound();
    return (
      <Card role="alert" className="px-6 py-14 text-center">
        <div className="font-semibold text-text-strong">ارزیابی بارگذاری نشد</div>
        <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
      </Card>
    );
  }
}
