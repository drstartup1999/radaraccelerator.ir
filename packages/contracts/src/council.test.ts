import { describe, expect, it } from 'vitest';
import { averageAnswers, councilOutcome } from './council.js';

describe('council result (P-40)', () => {
  it('derives the outcome from the thresholds', () => {
    expect(councilOutcome(4.2, 4, 3)).toBe('accepted');
    expect(councilOutcome(4, 4, 3)).toBe('accepted');
    expect(councilOutcome(3.5, 4, 3)).toBe('conditional');
    expect(councilOutcome(2.9, 4, 3)).toBe('rejected');
    expect(councilOutcome(3.5, 4, null)).toBe('rejected');
    expect(councilOutcome(5, null, 3)).toBeNull();
  });
  it('averages each criterion over the members who scored it', () => {
    expect(averageAnswers(['a', 'b', 'c'], [{ a: 4, b: 3 }, { a: 5, b: 2, x: 9 }, { a: 3 }])).toEqual({ a: 4, b: 2.5 });
    expect(averageAnswers(['a'], [{ a: 4 }, { a: 5 }, { a: 5 }])).toEqual({ a: 4.67 });
  });
});
