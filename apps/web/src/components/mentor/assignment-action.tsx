'use client';

import type { MentorAssignment } from '@radar/contracts';
import { Button, buttonVariants } from '@radar/ui';
import { Eye, Lock, PenLine, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, type ClientApiError } from '@/lib/client-api';
import { mentorEvaluationHref } from './bits';

/** Start / continue / view one assignment. Starting creates the user's draft for the current stage. */
export function AssignmentAction({ a, compact }: { a: MentorAssignment; compact?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (a.status === 'submitted' && a.evaluationId) {
    return (
      <Link href={mentorEvaluationHref(a.evaluationId)} className={buttonVariants({ variant: 'secondary', size: 'sm' })} aria-label={`مشاهده‌ی ارزیابی ${a.company.name}`}>
        <Eye className="size-4" aria-hidden />
        مشاهده
      </Link>
    );
  }
  if (a.status === 'taken') {
    return <span className="inline-flex items-center gap-1 whitespace-nowrap text-[13px] text-muted"><Lock className="size-3.5" aria-hidden /> در دست {a.takenBy?.fullName ?? 'همکار'}</span>;
  }
  if (a.formMissing) {
    return <span className="inline-flex items-center gap-1 whitespace-nowrap text-[13px] text-warning"><TriangleAlert className="size-4" aria-hidden /> {compact ? 'فرم تعیین نشده' : 'مدیر هنوز فرم این مرحله را تعیین نکرده'}</span>;
  }
  const continuing = a.status === 'draft';
  const go = async () => {
    if (continuing && a.evaluationId) {
      router.push(mentorEvaluationHref(a.evaluationId));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { id } = await api<{ id: string }>(`/mentor/evaluations/applications/${a.applicationId}`, { method: 'POST', body: { stage: a.stage.kind } });
      router.push(mentorEvaluationHref(id));
    } catch (e) {
      setError((e as ClientApiError).message);
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col items-start gap-1">
      <Button size="sm" variant={continuing ? 'secondary' : 'primary'} onClick={go} loading={busy} aria-label={`${continuing ? 'ادامه' : 'ارزیابی'} ${a.company.name}`}>
        <PenLine className="size-4" aria-hidden />
        {continuing ? 'ادامه' : 'ارزیابی'}
      </Button>
      {error ? <span role="alert" className="text-[12.5px] text-danger">{error}</span> : null}
    </div>
  );
}
