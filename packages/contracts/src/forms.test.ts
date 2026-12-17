import { describe, expect, it } from 'vitest';
import { formDefinitionSchema, publishProblems, validateAnswers, weightedScore, type FormDefinition } from './forms.js';

const def: FormDefinition = {
  scoring: { min: 1, max: 5 },
  sections: [
    {
      id: 'sec1aaaa',
      title: 'اطلاعات',
      fields: [
        { id: 'name1aaa', type: 'short_text', label: 'نام', required: true },
        { id: 'size1aaa', type: 'single_choice', label: 'اندازه', required: false, options: [{ id: 'smallaaa', label: 'کوچک' }, { id: 'largeaaa', label: 'بزرگ' }] },
        { id: 'emp1aaaa', type: 'number', label: 'کارکنان', required: false, min: 1, max: 500 },
      ],
    },
    {
      id: 'sec2aaaa',
      title: 'ارزیابی',
      fields: [
        { id: 'crit1aaa', type: 'score', label: 'آمادگی', required: true, weight: 2 },
        { id: 'crit2aaa', type: 'score', label: 'تیم', required: true, weight: 1 },
      ],
    },
  ],
};

describe('form definitions', () => {
  it('accepts a valid definition and rejects duplicate ids and thin choices', () => {
    expect(formDefinitionSchema.safeParse(def).success).toBe(true);
    const dup = structuredClone(def);
    dup.sections[1]!.fields[0]!.id = 'name1aaa';
    expect(formDefinitionSchema.safeParse(dup).success).toBe(false);
    const thin = structuredClone(def);
    thin.sections[0]!.fields[1]!.options = [{ id: 'onlyaaaa', label: 'یکی' }];
    expect(formDefinitionSchema.safeParse(thin).success).toBe(false);
  });

  it('lists what blocks publishing', () => {
    expect(publishProblems(def)).toEqual([]);
    expect(publishProblems({ ...def, sections: [{ id: 'emptyaaa', title: 'خالی', fields: [] }] })).toHaveLength(2);
  });

  it('validates answers per field', () => {
    expect(validateAnswers(def, {})).toEqual({ name1aaa: 'به این پرسش پاسخ دهید.', crit1aaa: 'به این پرسش پاسخ دهید.', crit2aaa: 'به این پرسش پاسخ دهید.' });
    const errs = validateAnswers(def, { name1aaa: 'الف', size1aaa: 'nope', emp1aaaa: 900, crit1aaa: 6, crit2aaa: 3 });
    expect(Object.keys(errs).sort()).toEqual(['crit1aaa', 'emp1aaaa', 'size1aaa']);
  });

  it('computes the weighted average of answered criteria', () => {
    expect(weightedScore(def, { crit1aaa: 5, crit2aaa: 2 })).toEqual({ score: 4, answered: 2, total: 2 });
    expect(weightedScore(def, { crit2aaa: 3 })).toEqual({ score: 3, answered: 1, total: 2 });
    expect(weightedScore(def, {}).score).toBeNull();
  });
});
