import { describe, expect, it } from 'vitest';
import { applicantForm, applicationProgress, keepFormAnswers, submitBlockers } from './applications.js';
import type { FormDefinition } from './forms.js';

const form: FormDefinition = {
  scoring: { min: 1, max: 5 },
  sections: [
    { id: 'one1', title: 'یک', fields: [{ id: 'why1', type: 'long_text', label: 'چرا', required: true }, { id: 'scr1', type: 'score', label: 'امتیاز', required: true }] },
    { id: 'two2', title: 'فقط امتیاز', fields: [{ id: 'scr2', type: 'score', label: 'امتیاز ۲', required: false }] },
    { id: 'thr3', title: 'سه', fields: [{ id: 'num1', type: 'number', label: 'عدد', required: false, min: 1 }] },
  ],
};

describe('applications', () => {
  it('applicants never see score criteria; sections left empty are dropped', () => {
    const a = applicantForm(form);
    expect(a.sections.map((s) => s.id)).toEqual(['one1', 'thr3']);
    expect(JSON.stringify(a)).not.toContain('score');
  });

  it('keeps only answers to questions in the form', () => {
    expect(keepFormAnswers(applicantForm(form), { why1: 'x', scr1: 5, ghost: 'y' })).toEqual({ why1: 'x' });
  });

  it('progress counts required answers and flags invalid ones with Persian digits', () => {
    const a = applicantForm(form);
    const p = applicationProgress(a, { num1: 0 });
    expect(p.percent).toBe(0);
    expect(p.complete).toBe(false);
    expect(p.errors.num1).toBe('کمترین مقدار ۱ است.');
    expect(applicationProgress(a, { why1: 'x' }).complete).toBe(true);
  });

  it('lists what blocks submission', () => {
    const detail = { form: { name: 'f', version: 1, definition: applicantForm(form) }, answers: {}, program: { id: 'p', title: 't', slug: 's', applyUntil: null, applicationOpen: false } };
    expect(submitBlockers({ completion: { percent: 50 }, detail })).toHaveLength(3);
    expect(submitBlockers({ completion: { percent: 100 }, detail: { ...detail, answers: { why1: 'x' }, program: { ...detail.program, applicationOpen: true } } })).toEqual([]);
  });
});

describe('file questions', () => {
  it('need at least one kind and count files against the limit', async () => {
    const { formFieldSchema, validateAnswers } = await import('./forms.js');
    expect(formFieldSchema.safeParse({ id: 'doc1', type: 'file', label: 'مدرک', required: true, fileKinds: [] }).success).toBe(false);
    const f = { id: 'doc1', type: 'file' as const, label: 'مدرک', required: true, fileKinds: ['pdf' as const], maxFiles: 1 };
    const d = { scoring: { min: 1, max: 5 }, sections: [{ id: 'sec1', title: 'س', fields: [f] }] };
    const id = '11111111-1111-4111-8111-111111111111';
    expect(validateAnswers(d, { doc1: [] }).doc1).toBe('به این پرسش پاسخ دهید.');
    expect(validateAnswers(d, { doc1: [id] }).doc1).toBeUndefined();
    expect(validateAnswers(d, { doc1: [id, id] }).doc1).toBe('حداکثر ۱ فایل.');
  });
});
