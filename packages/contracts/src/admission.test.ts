import { describe, expect, it } from 'vitest';
import { admissionMissing, admissionOutcome, admissionSetupSchema, defaultStages, thresholdProblems } from './admission.js';

const V = '11111111-1111-4111-8111-111111111111';

describe('admission stages', () => {
  it('requires the application and council stages and sane thresholds', () => {
    const stages = defaultStages();
    expect(admissionSetupSchema.safeParse({ stages, expectedVersion: '' }).success).toBe(true);
    const off = defaultStages().map((s) => (s.kind === 'council' ? { ...s, enabled: false } : s));
    expect(admissionSetupSchema.safeParse({ stages: off, expectedVersion: '' }).success).toBe(false);
    const psych = defaultStages().map((s) => (s.kind === 'psychological' ? { ...s, enabled: true, passScore: 3 } : s));
    expect(admissionSetupSchema.safeParse({ stages: psych, expectedVersion: '' }).success).toBe(false);
    const upside = defaultStages().map((s) => (s.kind === 'council' ? { ...s, acceptScore: 3, conditionalScore: 4 } : s));
    expect(admissionSetupSchema.safeParse({ stages: upside, expectedVersion: '' }).success).toBe(false);
  });

  it('lists what is missing and checks thresholds against the form scale', () => {
    const stages = defaultStages().map((s) => (s.kind === 'council' ? { ...s, formVersionId: V, acceptScore: 4, conditionalScore: 6 } : s));
    const forms = new Map([[V, { scale: { min: 1, max: 5 }, criteria: 3 }]]);
    const missing = admissionMissing(stages, forms);
    expect(missing.map((m) => m.kind)).toEqual(['application', 'cv_review', 'initial_interview']);
    expect(thresholdProblems(stages, forms).council).toBeDefined();
  });

  it('turns a council score into an outcome', () => {
    const t = { acceptScore: 4, conditionalScore: 3.5 };
    expect(admissionOutcome(4.2, t)).toBe('accepted');
    expect(admissionOutcome(3.6, t)).toBe('conditional');
    expect(admissionOutcome(2, t)).toBe('rejected');
    expect(admissionOutcome(5, { acceptScore: null, conditionalScore: null })).toBeNull();
  });
});
