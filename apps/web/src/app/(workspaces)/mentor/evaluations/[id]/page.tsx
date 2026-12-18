import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { EvaluationEditor } from '@/components/evaluation/evaluation-editor';
import { MENTOR_EVALUATIONS, mentorFileBase } from '@/components/mentor/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { ApiError, getMentorEvaluation } from '@/lib/server-api';

export const metadata: Metadata = { title: 'ارزیابی متقاضی' };

export default async function MentorEvaluationPage({ params }: { params: Promise<{ id: string }> }) {
  await requireModule('mentor', 'mentor.evaluations');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  try {
    const d = await getMentorEvaluation(id);
    const back = d.status === 'submitted' ? `${MENTOR_EVALUATIONS}?filter=done` : MENTOR_EVALUATIONS;
    return (
      <EvaluationEditor
        key={`${d.id}-${d.status}`}
        d={d}
        routes={{ api: '/mentor/evaluations', back: { href: back, label: 'ارزیابی‌ها و گزارش‌ها' }, afterDiscard: MENTOR_EVALUATIONS, fileBase: mentorFileBase(d.applicationId) }}
      />
    );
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
