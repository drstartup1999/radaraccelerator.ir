'use client';

import { newFormId, QUIZ_LIMITS, type Quiz } from '@radar/contracts';
import { Button, Checkbox, Field, Input, Radio } from '@radar/ui';
import { Plus, Trash2 } from 'lucide-react';
import { n } from './bits';

export const emptyQuestion = (): Quiz['questions'][number] => ({
  id: newFormId(),
  text: '',
  multiple: false,
  options: [
    { id: newFormId(), text: '', correct: true },
    { id: newFormId(), text: '', correct: false },
  ],
});
export const emptyQuiz = (): Quiz => ({ passPercent: QUIZ_LIMITS.passDefault, questions: [emptyQuestion()] });

/** Admin › lesson › end-of-lesson quiz (P-46): questions with one or several right options and a pass mark. */
export function QuizEditor({ id, quiz, onChange, errors, readOnly }: { id: string; quiz: Quiz; onChange: (q: Quiz) => void; errors: (path: string) => string | undefined; readOnly: boolean }) {
  const setQ = (i: number, p: Partial<Quiz['questions'][number]>) => onChange({ ...quiz, questions: quiz.questions.map((q, j) => (j === i ? { ...q, ...p } : q)) });
  return (
    <div className="mt-3 space-y-4 rounded-control border border-border bg-surface-2/40 p-3 sm:p-4">
      <Field id={`${id}-pass`} label="حد قبولی (درصد)" required hint="شرکت با رسیدن به این درصد پاسخ درست، درس را تمام می‌کند." error={errors('quiz.passPercent')} className="max-w-[220px]">
        <Input id={`${id}-pass`} inputMode="numeric" value={String(quiz.passPercent)} disabled={readOnly} onChange={(e) => onChange({ ...quiz, passPercent: Number(e.target.value.replace(/[^\d]/g, '').slice(0, 3)) || 0 })} />
      </Field>
      {errors('quiz.questions') ? <p className="text-[13px] text-danger">{errors('quiz.questions')}</p> : null}
      <ol className="space-y-4">
        {quiz.questions.map((q, i) => (
          <li key={q.id} className="rounded-control border border-border bg-surface p-3" aria-label={`پرسش ${n(i + 1)}`}>
            <div className="flex items-start gap-2">
              <Field id={`${id}-q-${q.id}`} label={`پرسش ${n(i + 1)}`} required className="flex-1" error={errors(`quiz.questions.${i}.text`)}>
                <Input id={`${id}-q-${q.id}`} value={q.text} maxLength={QUIZ_LIMITS.textMax} disabled={readOnly} onChange={(e) => setQ(i, { text: e.target.value })} />
              </Field>
              {readOnly || quiz.questions.length === 1 ? null : (
                <Button variant="ghost" size="icon" className="mt-7" onClick={() => onChange({ ...quiz, questions: quiz.questions.filter((_, j) => j !== i) })} aria-label={`حذف پرسش ${n(i + 1)}`}><Trash2 aria-hidden /></Button>
              )}
            </div>
            <Checkbox
              label="چند گزینه‌ی درست دارد"
              checked={q.multiple}
              disabled={readOnly}
              onChange={(e) => {
                const multiple = e.target.checked;
                // A single-answer question keeps only its first right option.
                const first = q.options.findIndex((o) => o.correct);
                setQ(i, { multiple, options: multiple ? q.options : q.options.map((o, k) => ({ ...o, correct: k === Math.max(0, first) })) });
              }}
            />
            <fieldset className="mt-1 space-y-2">
              <legend className="text-[13px] text-muted">{q.multiple ? 'گزینه‌ها؛ همه‌ی گزینه‌های درست را علامت بزنید' : 'گزینه‌ها؛ گزینه‌ی درست را انتخاب کنید'}</legend>
              {q.options.map((o, k) => (
                <div key={o.id} className="flex items-center gap-2">
                  {q.multiple ? (
                    <Checkbox label="" aria-label={`گزینه‌ی ${n(k + 1)} درست است`} checked={o.correct} disabled={readOnly} onChange={(e) => setQ(i, { options: q.options.map((x) => (x.id === o.id ? { ...x, correct: e.target.checked } : x)) })} className="shrink-0" />
                  ) : (
                    <Radio label="" name={`${id}-q-${q.id}-right`} aria-label={`گزینه‌ی ${n(k + 1)} درست است`} checked={o.correct} disabled={readOnly} onChange={() => setQ(i, { options: q.options.map((x) => ({ ...x, correct: x.id === o.id })) })} className="shrink-0" />
                  )}
                  <label htmlFor={`${id}-o-${o.id}`} className="sr-only">{`متن گزینه‌ی ${n(k + 1)} پرسش ${n(i + 1)}`}</label>
                  <Input id={`${id}-o-${o.id}`} value={o.text} maxLength={QUIZ_LIMITS.textMax} disabled={readOnly} placeholder={`گزینه‌ی ${n(k + 1)}`} onChange={(e) => setQ(i, { options: q.options.map((x) => (x.id === o.id ? { ...x, text: e.target.value } : x)) })} />
                  {readOnly || q.options.length <= QUIZ_LIMITS.optionsMin ? null : (
                    <Button variant="ghost" size="icon" onClick={() => setQ(i, { options: q.options.filter((x) => x.id !== o.id) })} aria-label={`حذف گزینه‌ی ${n(k + 1)}`}><Trash2 aria-hidden /></Button>
                  )}
                </div>
              ))}
              {errors(`quiz.questions.${i}.options`) ? <p className="text-[13px] text-danger">{errors(`quiz.questions.${i}.options`)}</p> : null}
              {readOnly || q.options.length >= QUIZ_LIMITS.optionsMax ? null : (
                <Button variant="ghost" size="sm" onClick={() => setQ(i, { options: [...q.options, { id: newFormId(), text: '', correct: false }] })}><Plus aria-hidden /> گزینه‌ی دیگر</Button>
              )}
            </fieldset>
          </li>
        ))}
      </ol>
      {readOnly || quiz.questions.length >= QUIZ_LIMITS.questionsMax ? null : (
        <Button variant="secondary" size="sm" onClick={() => onChange({ ...quiz, questions: [...quiz.questions, emptyQuestion()] })}><Plus aria-hidden /> پرسش تازه</Button>
      )}
    </div>
  );
}
