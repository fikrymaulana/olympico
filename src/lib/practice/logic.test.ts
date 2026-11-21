import { describe, it, expect } from 'vitest';
import { gradeResponse, selectQuestions } from './logic';

describe('gradeResponse', () => {
  const choice = { correctChoiceLabels: ['C'], acceptedAnswers: null };
  it('grades single choice by label', () => {
    expect(gradeResponse('single_choice', choice, { choiceLabels: ['C'] })).toBe(true);
    expect(gradeResponse('single_choice', choice, { choiceLabels: ['B'] })).toBe(false);
    expect(gradeResponse('single_choice', choice, { choiceLabels: ['B', 'C'] })).toBe(false);
    expect(gradeResponse('single_choice', choice, {})).toBe(false);
  });

  it('grades multiple select as an exact set', () => {
    const key = { correctChoiceLabels: ['A', 'C'], acceptedAnswers: null };
    expect(gradeResponse('multiple_select', key, { choiceLabels: ['C', 'A'] })).toBe(true);
    expect(gradeResponse('multiple_select', key, { choiceLabels: ['A'] })).toBe(false);
  });

  it('grades numbers numerically and tolerates common formats', () => {
    const key = { correctChoiceLabels: null, acceptedAnswers: ['26'] };
    for (const value of ['26', ' 26 ', '26.0', '026']) expect(gradeResponse('numeric', key, { value }), value).toBe(true);
    for (const value of ['25', '', 'twenty-six', '26cm']) expect(gradeResponse('numeric', key, { value }), value).toBe(false);
    const thousands = { correctChoiceLabels: null, acceptedAnswers: ['1000'] };
    expect(gradeResponse('numeric', thousands, { value: '1,000' })).toBe(true);
    const decimal = { correctChoiceLabels: null, acceptedAnswers: ['2.5'] };
    expect(gradeResponse('numeric', decimal, { value: '2,5' })).toBe(true);
  });

  it('grades short text ignoring case and extra spaces', () => {
    const key = { correctChoiceLabels: null, acceptedAnswers: ['Mercury'] };
    expect(gradeResponse('short_text', key, { value: '  mercury ' })).toBe(true);
    expect(gradeResponse('short_text', key, { value: 'Venus' })).toBe(false);
  });
});

describe('selectQuestions', () => {
  const pool = [
    { id: 'e1', difficulty: 'easy' as const },
    { id: 'm1', difficulty: 'medium' as const },
    { id: 'm2', difficulty: 'medium' as const },
    { id: 'h1', difficulty: 'hard' as const },
  ];
  it('prefers the chosen level, then the nearest levels', () => {
    const chosen = selectQuestions(pool, 'medium', 3, () => 0.5).map((q) => q.id);
    expect(chosen.slice(0, 2).sort()).toEqual(['m1', 'm2']);
    expect(['e1', 'h1']).toContain(chosen[2]);
    expect(selectQuestions(pool, 'hard', 2, () => 0.5).map((q) => q.id)).toEqual(['h1', expect.stringMatching(/^m/)]);
  });

  it('never returns more than exist or duplicates', () => {
    const chosen = selectQuestions(pool, 'easy', 10).map((q) => q.id);
    expect(chosen).toHaveLength(4);
    expect(new Set(chosen).size).toBe(4);
  });
});

import { selectAdaptiveNext } from './logic';

describe('selectAdaptiveNext', () => {
  const pool = [
    { id: 'e1', difficulty: 'easy' as const },
    { id: 'm1', difficulty: 'medium' as const },
    { id: 'm2', difficulty: 'medium' as const },
    { id: 'h1', difficulty: 'hard' as const },
  ];
  const none = { exclude: new Set<string>(), due: new Set<string>(), seenRecently: new Set<string>() };

  it('picks the current level, preferring due and unseen questions', () => {
    expect(selectAdaptiveNext(pool, 'medium', { ...none, due: new Set(['m2']) })?.id).toBe('m2');
    expect(selectAdaptiveNext(pool, 'medium', { ...none, seenRecently: new Set(['m1']) })?.id).toBe('m2');
  });

  it('falls back to the nearest level and skips questions already in the session', () => {
    expect(selectAdaptiveNext(pool, 'hard', { ...none, exclude: new Set(['h1']) })?.id).toMatch(/^m/);
    expect(selectAdaptiveNext(pool, 'easy', { ...none, exclude: new Set(['e1', 'm1', 'm2', 'h1']) })).toBeNull();
  });
});
