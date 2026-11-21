/**
 * Learning algorithms (ADR 0008; rules in docs/LEARNING_ALGORITHMS.md).
 * Pure functions: no database, no clock. Every tunable value comes from
 * ./config. These are provisional and not scientifically validated.
 */

import { ADAPTIVE_CONFIG, MASTERY_CONFIG, SPACED_REPETITION_CONFIG as SR } from './config';

export type Level = 'easy' | 'medium' | 'hard';

// ==================== Quality ====================

/** Maps an outcome to an SM-2 quality score (0 to 5). */
export function qualityFor(outcome: { isCorrect: boolean; usedHelp: boolean; skipped?: boolean }): number {
  if (outcome.skipped) return SR.quality.skipped;
  if (!outcome.isCorrect) return SR.quality.wrong;
  return outcome.usedHelp ? SR.quality.correctAfterHintOrTutorial : SR.quality.correctNoHelp;
}

// ==================== Spaced repetition (SM-2-inspired) ====================

export type ReviewState = { easeFactor: number; interval: number; repetitions: number; lapses: number };

export const NEW_REVIEW_STATE: ReviewState = { easeFactor: SR.initialEaseFactor, interval: 0, repetitions: 0, lapses: 0 };

export function nextReview(state: ReviewState, quality: number): ReviewState {
  const q = Math.max(0, Math.min(5, quality));
  const easeFactor = Math.max(SR.minimumEaseFactor, state.easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));

  if (q < SR.passingQuality) {
    // Failed: start again tomorrow. A lapse is forgetting something already learned.
    return { easeFactor, interval: SR.firstIntervalDays, repetitions: 0, lapses: state.lapses + (state.repetitions > 0 ? 1 : 0) };
  }
  const repetitions = state.repetitions + 1;
  const interval =
    repetitions === 1 ? SR.firstIntervalDays
    : repetitions === 2 ? SR.secondIntervalDays
    : Math.min(SR.maximumIntervalDays, Math.round(state.interval * state.easeFactor));
  return { easeFactor, interval, repetitions, lapses: state.lapses };
}

// ==================== Adaptive difficulty (rule-based) ====================

export type AdaptiveState = { level: Level; streakCorrect: number; streakIncorrect: number };

export const NEW_ADAPTIVE_STATE: AdaptiveState = { level: ADAPTIVE_CONFIG.startLevel, streakCorrect: 0, streakIncorrect: 0 };

export function nextAdaptive(state: AdaptiveState, isCorrect: boolean): AdaptiveState & { changed: null | 'up' | 'down' } {
  const levels = ADAPTIVE_CONFIG.levels as readonly Level[];
  const index = levels.indexOf(state.level);
  const streakCorrect = isCorrect ? state.streakCorrect + 1 : 0;
  const streakIncorrect = isCorrect ? 0 : state.streakIncorrect + 1;

  if (streakCorrect >= ADAPTIVE_CONFIG.correctStreakToLevelUp && index < levels.length - 1) {
    return { level: levels[index + 1], streakCorrect: 0, streakIncorrect: 0, changed: 'up' };
  }
  if (streakIncorrect >= ADAPTIVE_CONFIG.wrongStreakToLevelDown && index > 0) {
    return { level: levels[index - 1], streakCorrect: 0, streakIncorrect: 0, changed: 'down' };
  }
  return { level: state.level, streakCorrect, streakIncorrect, changed: null };
}

// ==================== Mastery (provisional) ====================

export type Attempt = { isCorrect: boolean; difficulty: Level | null; usedHelp: boolean };
export type MasteryLevel = (typeof MASTERY_CONFIG.levels)[number]['level'];

/** Attempts newest first. Returns null score when there are too few attempts. */
export function masteryFrom(attempts: Attempt[]): { score: number | null; level: MasteryLevel | null; window: number } {
  const window = attempts.slice(0, MASTERY_CONFIG.windowAttempts);
  if (window.length < MASTERY_CONFIG.minimumAttempts) return { score: null, level: null, window: window.length };

  const correct = window.filter((a) => a.isCorrect);
  const accuracy = correct.length / window.length;
  const difficultyScore = correct.length
    ? correct.reduce((sum, a) => sum + MASTERY_CONFIG.difficultyScore[a.difficulty ?? 'medium'], 0) / correct.length
    : 0;
  const independence = correct.length ? correct.filter((a) => !a.usedHelp).length / correct.length : 0;

  const w = MASTERY_CONFIG.weights;
  const raw = 100 * (w.accuracy * accuracy + w.difficulty * difficultyScore + w.independence * independence);
  // One decimal place; the epsilon stops 62.75 (stored as 62.7499...) rounding down.
  const score = Math.round(raw * 10 + 1e-9) / 10;
  const level = [...MASTERY_CONFIG.levels].reverse().find((l) => score >= l.from)!.level;
  return { score, level, window: window.length };
}
