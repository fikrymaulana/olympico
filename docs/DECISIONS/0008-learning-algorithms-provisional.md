# 0008: Rule-based, configurable, provisional learning algorithms

- Status: Accepted
- Date: 2026-11-21
- Decided by: product owner

## Decision
- Adaptive difficulty: simple, explainable rules with configurable thresholds. No machine learning in the first release.
- Spaced repetition: SM-2-inspired scheduling, modular and configurable.
- Mastery: a provisional, configurable formula. Never presented as scientifically validated.
- Practice sessions expire after 24 hours of inactivity (configurable).

## Consequences
Rules, inputs, thresholds and limitations are documented in `docs/LEARNING_ALGORITHMS.md`. All tunable values live in one module, `src/lib/learning/config.ts`, so they can be changed without touching the algorithms.
