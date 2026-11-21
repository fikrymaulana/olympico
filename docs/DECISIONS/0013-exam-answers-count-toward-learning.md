# 0013: Mock exam answers count toward review and mastery

- Status: Accepted
- Date: 2026-11-21
- Decided by: product owner (answer to KI-078)

## Decision
When a mock exam finishes (submitted or timed out), each answered question is treated like a practice answer for:
- spaced-repetition review schedules (wrong answers come back in "Questions I got wrong"), and
- topic mastery (the last 20 answers per topic now include exam answers; exams have no hints).

Skipped exam questions are not counted. The adaptive practice level is not changed by exams: it belongs to adaptive practice sessions (ADR 0008).

## Consequences
- Nothing is recorded while an exam is running, so pausing or leaving an exam has no effect on learning state until it ends.
- Weekly "questions answered" counts on the progress pages stay practice-only and are labelled that way.
- Implemented in `src/lib/exams/service.ts` (`finishExam`) and `src/lib/learning/state.ts` (mastery query).
