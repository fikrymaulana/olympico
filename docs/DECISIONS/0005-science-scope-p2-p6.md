# 0005: Science covers Primary 2 to 6

- Status: Accepted
- Date: 2026-11-21
- Decided by: product owner

## Context
No Science P1 papers exist in `JISMO/`.

## Decision
Mathematics covers P1 to P6. Science covers P2 to P6. Science P1 is skipped.

## Consequences
Grade/subject availability must be data-driven (a subject-grade availability table or rule), not assumed P1 to P6 for both, so P1 Science can be added later without code changes. The UI must not offer Science for P1 students.
