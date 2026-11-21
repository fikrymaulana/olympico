# Learning Algorithms

Status: **provisional** (ADR 0008, owner decision 2026-11-21). These are simple, explainable starting rules. They are not scientifically validated and must not be presented to parents or students as if they were. All numbers below are defaults in `src/lib/learning/config.ts` and can be changed there.

Implementation status (2026-11-21, T-402): **implemented** in `src/lib/learning/algorithms.ts` (pure rules, 11 tests) and `src/lib/learning/state.ts` (database updates, 5 tests), called on every practice answer. Adaptive mode is offered for a whole subject or one topic, not for a random mix (levels are per subject). "Correct after a wrong attempt" (quality 3) is not used yet because practice gives one attempt per question. Not browser-tested (see `anti-slop/gate-004-2026-11-21.md`).

---

## 1. Adaptive difficulty (rule-based)

Applies only to practice sessions with `difficulty_mode = adaptive`.

- State per student, subject and grade (`difficulty_adjustments`): current level and the current right/wrong streak.
- New students start at **Medium**.
- After each answered question:
  - **3 correct in a row** at the current level: move up one level (max Hard).
  - **2 wrong in a row**: move down one level (min Easy).
  - The streak resets whenever the level changes.
- Choosing the next question: a random published question at the current level that the student has not seen in the last **30 days**, preferring questions due for spaced review. If none is available at that level, use the nearest level and tell the student.
- Explainable: the parent dashboard can say, for example, "Moved up to Hard after 3 correct answers in a row."

Fixed difficulty modes (Easy, Medium, Hard) draw only from that level.

## 2. Spaced repetition (SM-2-inspired)

State per student and question (`spaced_repetition_schedules`): ease factor, interval, repetitions, next review date.

**How correctness sets the quality score (0 to 5):**

| Outcome | Quality |
|---|---|
| Correct, no hint or tutorial | 5 |
| Correct after a hint or the tutorial | 4 |
| Correct after a wrong attempt | 3 |
| Wrong | 2 |
| Skipped | 0 |

**How the schedule changes:**
- Quality **3 or more** (passed): repetitions + 1. Interval becomes 1 day for the first pass, 6 days for the second, then `round(previous interval × ease factor)`, capped at 180 days.
- Quality **below 3** (failed): repetitions reset to 0 and the interval to 1 day, so the question comes back tomorrow.
- Ease factor (start 2.5) is updated each time with the SM-2 formula `EF + (0.1 − (5 − q) × (0.08 + (5 − q) × 0.02))` and never drops below 1.3.

**Repeated mistakes:** each failure lowers the ease factor, so even after the student later gets it right, the question returns sooner than an easy one would. A question answered wrong several times in a row keeps a 1-day interval and a low ease factor.

**Weak questions:** a question is "weak" while its last quality was below 3 or it is due for review. Weak-question practice draws from these, most overdue first.

## 3. Mastery (provisional formula)

Per student and topic (`user_mastery`).

**Inputs** (most recent 20 attempts in the topic):
- accuracy = correct ÷ attempts
- difficulty score = average over correct answers of Easy 0.33, Medium 0.67, Hard 1.0
- independence = share of correct answers given without a hint or the tutorial

**Calculation:** `mastery = 100 × (0.6 × accuracy + 0.25 × difficulty score + 0.15 × independence)`

**Thresholds:** fewer than 5 attempts: show "Not enough practice yet". Otherwise: Novice 0 to 19, Beginner 20 to 34, Developing 35 to 49, Proficient 50 to 69, Advanced 70 to 84, Expert 85 to 100.

**How it changes over time:** it is recalculated after every attempt in the topic. Because only the last 20 attempts count, old mistakes stop affecting the score as the student improves, and a run of new mistakes lowers it again.

**Limitations (show these to parents in plain words):**
- It measures performance on the questions this app happens to contain, not the whole curriculum.
- Small samples are noisy; 5 to 20 attempts is not a reliable measure of ability.
- Difficulty labels are set by reviewers, not calibrated against real student data.
- Speed is deliberately ignored so slower readers are not penalised; this means it cannot tell fluent from slow-but-correct.
- The weights (0.6 / 0.25 / 0.15) are judgement calls, not research findings.

## 4. Practice session expiry

A practice session with no activity for **24 hours** (`last_activity_at`) becomes `expired`. Answers already given are kept and still count toward spaced repetition and mastery. Exams are different: they close at their deadline (see the product specification, Reconciliation R2 #7).
