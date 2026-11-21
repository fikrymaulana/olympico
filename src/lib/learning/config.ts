/**
 * Tunable values for the learning algorithms (ADR 0008).
 *
 * Every threshold the adaptive, spaced-repetition, mastery and expiry rules
 * use lives here, so it can be changed without touching algorithm code.
 * Rules and limitations are documented in docs/LEARNING_ALGORITHMS.md.
 * These values are provisional starting points, not validated research.
 */

export const ADAPTIVE_CONFIG = {
  startLevel: 'medium',
  levels: ['easy', 'medium', 'hard'],
  correctStreakToLevelUp: 3,
  wrongStreakToLevelDown: 2,
  avoidRepeatWithinDays: 30,
} as const;

export const SPACED_REPETITION_CONFIG = {
  // Quality scores (0 to 5) per outcome
  quality: {
    correctNoHelp: 5,
    correctAfterHintOrTutorial: 4,
    correctAfterWrongAttempt: 3,
    wrong: 2,
    skipped: 0,
  },
  passingQuality: 3, // below this the item resets
  initialEaseFactor: 2.5,
  minimumEaseFactor: 1.3,
  firstIntervalDays: 1,
  secondIntervalDays: 6,
  maximumIntervalDays: 180,
} as const;

export const MASTERY_CONFIG = {
  windowAttempts: 20, // only the most recent attempts per topic count
  minimumAttempts: 5, // below this, no mastery is shown
  weights: { accuracy: 0.6, difficulty: 0.25, independence: 0.15 },
  difficultyScore: { easy: 0.33, medium: 0.67, hard: 1.0 },
  // Lower bound (inclusive) of each level, score 0 to 100
  levels: [
    { level: 'novice', from: 0 },
    { level: 'beginner', from: 20 },
    { level: 'developing', from: 35 },
    { level: 'proficient', from: 50 },
    { level: 'advanced', from: 70 },
    { level: 'expert', from: 85 },
  ],
} as const;

export const PRACTICE_CONFIG = {
  inactivityExpiryHours: 24,
  lengths: [5, 10, 20, 30],
} as const;
