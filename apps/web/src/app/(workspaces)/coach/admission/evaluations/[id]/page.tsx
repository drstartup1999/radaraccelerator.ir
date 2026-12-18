import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { EvaluationEditor } from '@/components/coach/evaluation-editor';
import { requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getCoachEvaluation } from '@/lib/server-api';

export const metadata: Metadata = { title: 'ارزیابی متقاضی' };

export default async function CoachEvaluationPage({ params }: { params: Promise<{ id: string }> }) {
  await requireModule('coach', 'coach.admission');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  try {
    const d = await getCoachEvaluation(id);
    return <EvaluationEditor key={`${d.id}-${d.status}`} d={d} />;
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
