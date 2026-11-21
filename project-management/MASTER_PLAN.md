# Master Plan

Phases are ordered by dependency. A phase starts only with user approval. Status reflects 2026-11-21.

| Phase | Goal | Status |
|---|---|---|
| 0. Recovery | Reconstruct state, baseline, handover system | DONE (2026-11-21) |
| 1. Safety and foundation | Git for olympico, importer data backup, green build/typecheck/test/lint with no behavior change | NOT STARTED |
| 2. Requirements and schema reconciliation | Update spec to confirmed baseline, resolve design-review findings, redesign PostgreSQL schema, first reviewed migration | NOT STARTED |
| 3. Importer bridge | Read-only exporter from Question Pack / SQLite into PostgreSQL + object storage, with content-rights and approval status; idempotent | NOT STARTED |
| 4. Identity and families | Parent registration and email verification, login, sessions, password reset, child invitation by email, child password setup, consent | NOT STARTED |
| 5. Practice engine | Random, topic, year, subject, weak-question modes; lengths 5/10/20/30; immediate or end feedback; hints, explanations, tutorials; Easy/Medium/Hard and adaptive | NOT STARTED |
| 6. Mock exams | Original-paper and custom exams; server-authoritative timer; pause rules; review modes | NOT STARTED |
| 7. Learning loop | Weak-question tracking, spaced repetition, mastery | NOT STARTED |
| 8. Parent dashboard | Learning analytics per child | NOT STARTED |
| 9. Admin | Shared question bank management, approval and publication workflow, rights tracking | NOT STARTED |
| 10. Hardening and deployment | Privacy compliance (Indonesia PDP), security review, self-hosted Compose deployment, backups | NOT STARTED |

Cross-cutting from phase 2 on: i18n-ready content model (English first), payment-ready entitlement model (no payment provider), Anti-Slop for every UI deliverable.

## Principles

- The importer stays a separate tool. olympico consumes its output; it does not reimplement PDF parsing.
- The SQLite schema informs the mapping only; PostgreSQL is designed from the confirmed requirements.
- Nothing reaches students unless it has publication rights recorded and admin approval.
