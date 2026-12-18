import { describe, expect, it } from 'vitest';
import { companyStageState, evaluationProblems, evaluationScore, stageStates } from './evaluations.js';
import type { FormDefinition } from './forms.js';

const form: FormDefinition = {
  scoring: { min: 1, max: 5 },
  sections: [{ id: 's', title: 'x', fields: [{ id: 'a', type: 'score', label: 'a', required: false, weight: 2 }, { id: 'b', type: 'score', label: 'b', required: false, weight: 1 }] }],
};

describe('admission stage progress (P-38)', () => {
  const stages = (subs: (null | { passed: boolean | null })[]) =>
    (['application', 'cv_review', 'initial_interview', 'council'] as const).map((kind, i) => ({ kind, submitted: i === 0 ? null : (subs[i - 1] ?? null) }));
  it('a draft application is the current stage', () => expect(stageStates(stages([]), false)).toEqual(['current', 'upcoming', 'upcoming', 'upcoming']));
  it('moves on after each passed evaluation', () => expect(stageStates(stages([{ passed: true }]), true)).toEqual(['done', 'done', 'current', 'upcoming']));
  it('holds below the cut-off and hides that from the company', () => {
    const s = stageStates(stages([{ passed: false }]), true);
    expect(s).toEqual(['done', 'held', 'upcoming', 'upcoming']);
    expect(s.map(companyStageState)).toEqual(['done', 'current', 'upcoming', 'upcoming']);
  });
  it('the council stage stays current until its result exists (P-40)', () => {
    expect(stageStates(stages([{ passed: true }, { passed: true }]), true)).toEqual(['done', 'done', 'done', 'current']);
    expect(stageStates(stages([{ passed: true }, { passed: true }, { passed: true }]), true)).toEqual(['done', 'done', 'done', 'done']);
  });
});

describe('evaluation rules', () => {
  it('needs every criterion and a comment, except psychological criteria', () => {
    expect(Object.keys(evaluationProblems('cv_review', form, { a: 4 }, 'کوتاه').fields)).toEqual(['b']);
    expect(evaluationProblems('cv_review', form, { a: 4, b: 3 }, 'کوتاه').comment).toBeTruthy();
    expect(evaluationProblems('psychological', form, {}, 'یافته‌های مرتبط با تیم').fields).toEqual({});
  });
  it('scores with weights; psychological has no score', () => {
    expect(evaluationScore('cv_review', form, { a: 5, b: 2 })).toBe(4);
    expect(evaluationScore('psychological', form, { a: 5, b: 2 })).toBeNull();
  });
});
