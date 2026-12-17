'use client';

import type { Answers, FormDefinition } from '@radar/contracts';
import { Card } from '@radar/ui';
import { useState } from 'react';
import { FormRenderer, ScoreSummary } from '@/components/forms/form-renderer';

/** A frozen version, fillable for a quick check; nothing is saved. */
export function VersionView({ definition }: { definition: FormDefinition }) {
  const [answers, setAnswers] = useState<Answers>({});
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <Card className="min-w-0 p-5 md:p-7">
        <FormRenderer definition={definition} answers={answers} onChange={(id, v) => setAnswers((a) => ({ ...a, [id]: v }))} idPrefix="ver" />
      </Card>
      <aside className="min-w-0 lg:sticky lg:top-20 lg:self-start">
        <ScoreSummary definition={definition} answers={answers} />
      </aside>
    </div>
  );
}
