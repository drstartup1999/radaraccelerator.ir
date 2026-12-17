'use client';

import { validateAnswers, type Answers, type FormDefinition } from '@radar/contracts';
import { Alert, Button, Card, StatePanel } from '@radar/ui';
import { Eye, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { FormRenderer, ScoreSummary } from '@/components/forms/form-renderer';
import { formatNumber } from '@/lib/format';

/** The draft as the person filling it in will see it. Answers stay in the browser and are never saved. */
export function PreviewPanel({ def, onBuild }: { def: FormDefinition; onBuild: () => void }) {
  const [answers, setAnswers] = useState<Answers>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  if (!def.sections.some((s) => s.fields.length)) {
    return (
      <Card>
        <StatePanel icon={<Eye aria-hidden />} title="چیزی برای پیش‌نمایش نیست" description="اول چند پرسش به فرم اضافه کنید." action={<Button size="sm" variant="secondary" onClick={onBuild}>رفتن به ساخت فرم</Button>} />
      </Card>
    );
  }
  const errorCount = Object.keys(errors).length;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="min-w-0 p-5 md:p-7">
        <p className="mb-6 rounded-control bg-surface-2/60 px-3 py-2 text-[13px] text-muted">پیش‌نمایش پیش‌نویس فعلی. پاسخ‌ها فقط برای آزمایش است و ذخیره نمی‌شود.</p>
        <FormRenderer
          definition={def}
          answers={answers}
          errors={checked ? errors : {}}
          idPrefix="pv"
          onChange={(id, v) => {
            const next = { ...answers, [id]: v };
            setAnswers(next);
            if (checked) setErrors(validateAnswers(def, next));
          }}
        />
      </Card>
      <aside className="min-w-0 space-y-4 lg:sticky lg:top-20 lg:self-start" aria-label="بررسی پاسخ‌ها">
        <ScoreSummary definition={def} answers={answers} />
        <Card className="space-y-3 p-4">
          <Button
            className="w-full"
            onClick={() => {
              setChecked(true);
              setErrors(validateAnswers(def, answers));
            }}
          >
            بررسی پاسخ‌ها
          </Button>
          {checked ? (
            errorCount ? (
              <Alert tone="warning" title={`${formatNumber(errorCount)} پرسش پاسخ درست ندارد`}>پیام کنار هر پرسش نوشته شده است.</Alert>
            ) : (
              <Alert tone="success" title="همه‌ی پاسخ‌ها درست است">این فرم با همین پاسخ‌ها پذیرفته می‌شود.</Alert>
            )
          ) : null}
          <Button
            variant="ghost"
            className="w-full"
            onClick={() => {
              setAnswers({});
              setErrors({});
              setChecked(false);
            }}
          >
            <RotateCcw aria-hidden /> پاک کردن پاسخ‌ها
          </Button>
        </Card>
      </aside>
    </div>
  );
}
