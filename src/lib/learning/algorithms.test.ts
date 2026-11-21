import { describe, it, expect } from 'vitest';
import { masteryFrom, nextAdaptive, nextReview, NEW_ADAPTIVE_STATE, NEW_REVIEW_STATE, qualityFor, type Attempt } from './algorithms';

describe('qualityFor', () => {
  it('maps outcomes to the documented scores', () => {
    expect(qualityFor({ isCorrect: true, usedHelp: false })).toBe(5);
    expect(qualityFor({ isCorrect: true, usedHelp: true })).toBe(4);
    expect(qualityFor({ isCorrect: false, usedHelp: false })).toBe(2);
    expect(qualityFor({ isCorrect: false, usedHelp: false, skipped: true })).toBe(0);
  });
});

describe('nextReview (SM-2-inspired)', () => {
  it('schedules 1 day, then 6 days, then interval x ease factor', () => {
    const first = nextReview(NEW_REVIEW_STATE, 5);
    expect(first).toMatchObject({ interval: 1, repetitions: 1 });
    const second = nextReview(first, 5);
    expect(second).toMatchObject({ interval: 6, repetitions: 2 });
    const third = nextReview(second, 5);
    expect(third.interval).toBe(Math.round(6 * second.easeFactor));
    expect(third.repetitions).toBe(3);
  });

  it('resets to tomorrow on a failure and counts a lapse only after learning', () => {
    const fresh = nextReview(NEW_REVIEW_STATE, 2);
    expect(fresh).toMatchObject({ interval: 1, repetitions: 0, lapses: 0 });
    const learned = nextReview(nextReview(NEW_REVIEW_STATE, 5), 5);
    expect(nextReview(learned, 2)).toMatchObject({ interval: 1, repetitions: 0, lapses: 1 });
  });

  it('lowers the ease factor on mistakes but never below 1.3', () => {
    let state = NEW_REVIEW_STATE;
    for (let i = 0; i < 20; i++) state = nextReview(state, 2);
    expect(state.easeFactor).toBe(1.3);
  });

  it('caps intervals at 180 days', () => {
    let state = NEW_REVIEW_STATE;
    for (let i = 0; i < 30; i++) state = nextReview(state, 5);
    expect(state.interval).toBe(180);
  });
});

describe('nextAdaptive (rule-based)', () => {
  it('moves up after 3 correct in a row and resets the streak', () => {
    let state = { ...NEW_ADAPTIVE_STATE, changed: null as null | string };
    for (let i = 0; i < 2; i++) state = nextAdaptive(state, true);
    expect(state).toMatchObject({ level: 'medium', streakCorrect: 2, changed: null });
    state = nextAdaptive(state, true);
    expect(state).toMatchObject({ level: 'hard', streakCorrect: 0, changed: 'up' });
  });

  it('moves down after 2 wrong in a row, and stays within Easy to Hard', () => {
    let state = nextAdaptive(nextAdaptive(NEW_ADAPTIVE_STATE, false), false);
    expect(state).toMatchObject({ level: 'easy', changed: 'down' });
    state = nextAdaptive(nextAdaptive(state, false), false);
    expect(state).toMatchObject({ level: 'easy', changed: null });
  });

  it('a wrong answer breaks a correct streak', () => {
    const state = nextAdaptive(nextAdaptive(nextAdaptive(NEW_ADAPTIVE_STATE, true), true), false);
    expect(state).toMatchObject({ level: 'medium', streakCorrect: 0, streakIncorrect: 1 });
  });
});

describe('masteryFrom (provisional)', () => {
  const attempt = (isCorrect: boolean, difficulty: Attempt['difficulty'] = 'medium', usedHelp = false): Attempt => ({ isCorrect, difficulty, usedHelp });

  it('shows nothing with fewer than 5 attempts', () => {
    expect(masteryFrom([attempt(true), attempt(true)])).toEqual({ score: null, level: null, window: 2 });
  });

  it('computes 100 x (0.6 accuracy + 0.25 difficulty + 0.15 independence)', () => {
    const allHardNoHelp = Array.from({ length: 5 }, () => attempt(true, 'hard'));
    expect(masteryFrom(allHardNoHelp)).toMatchObject({ score: 100, level: 'expert' });
    const allWrong = Array.from({ length: 5 }, () => attempt(false));
    expect(masteryFrom(allWrong)).toMatchObject({ score: 0, level: 'novice' });
    // 3 of 5 correct, all medium, one with a hint: 0.6*0.6 + 0.25*0.67 + 0.15*(2/3) = 0.6275
    const mixed = [attempt(true), attempt(true), attempt(true, 'medium', true), attempt(false), attempt(false)];
    expect(masteryFrom(mixed)).toMatchObject({ score: 62.8, level: 'proficient' });
  });

  it('only counts the most recent 20 attempts', () => {
    const recentGood = Array.from({ length: 20 }, () => attempt(true, 'hard'));
    const oldBad = Array.from({ length: 30 }, () => attempt(false));
    expect(masteryFrom([...recentGood, ...oldBad])).toMatchObject({ score: 100, window: 20 });
  });
});
