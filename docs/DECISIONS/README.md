# Architecture Decision Records

One file per decision: `NNNN-short-title.md`, numbered from `0001`. Never edit an accepted ADR's decision; supersede it with a new ADR and link both ways.

## Template

```markdown
# NNNN: Title

- Status: Proposed | Accepted | Superseded by NNNN
- Date: YYYY-MM-DD
- Decided by: (user name or role; agents propose, the user accepts)

## Context
## Decision
## Consequences
## Alternatives considered
```

## Index

| ADR | Title | Status |
|---|---|---|
| [0001](0001-importer-out-of-scope-dummy-data.md) | Importer out of scope; web app uses dummy data | Accepted 2026-11-21; "out of scope" part superseded by 0014 |
| [0002](0002-jismo-content-internal-only.md) | JISMO content internal-only until rights confirmed | Accepted 2026-11-21 |
| [0003](0003-argon2id-password-hashing.md) | argon2id for password hashing | Accepted 2026-11-21 |
| [0004](0004-postgresql-instead-of-redis.md) | Drop Redis; use PostgreSQL | Accepted 2026-11-21 |
| [0005](0005-science-scope-p2-p6.md) | Science covers P2 to P6 | Accepted 2026-11-21 |
| [0006](0006-antislop-during-mode.md) | Anti-Slop in DURING mode | Accepted 2026-11-21 |
| [0007](0007-local-postgres-app.md) | Postgres.app locally, PostgreSQL in production, PGlite for tests | Accepted 2026-11-21; local part superseded by 0011 |
| [0008](0008-learning-algorithms-provisional.md) | Rule-based, configurable, provisional learning algorithms | Accepted 2026-11-21 |
| [0009](0009-child-data-minimisation-and-consent.md) | No child date of birth; consent lifecycle | Accepted 2026-11-21, legal review pending |
| [0010](0010-custom-mock-exams-admin-only.md) | Custom mock exams admin-only | Accepted 2026-11-21 |
| [0011](0011-dedicated-database-machine.md) | Development database on a dedicated machine (supersedes part of 0007) | Accepted 2026-11-21 |
| [0012](0012-duplicate-email-registration-error.md) | Sign-up with a registered email shows an error (KI-058) | Accepted 2026-11-21 |
| [0013](0013-exam-answers-count-toward-learning.md) | Mock exam answers count toward review and mastery (KI-078) | Accepted 2026-11-21 |
| [0014](0014-import-jismo-papers-for-pilot.md) | Use imported JISMO papers for the first pilot (supersedes part of 0001) | Accepted 2026-11-22 |
| [0015](0015-single-server-docker-local-image-storage.md) | One server with Docker Compose; question images on a local volume, no MinIO, for the pilot | Accepted 2026-11-22 |
| [0016](0016-pilot-without-email-and-signup-codes.md) | Pilot without email: sign-up codes, on-screen join links, admin reset links | Accepted 2026-11-22 |
| [0017](0017-app-name-olympico.md) | The app is called Olympico; JISMO means the competition and its papers | Accepted 2026-12-08 |

## Confirmed requirements not yet written as ADRs

The items below are **confirmed requirements from the product owner (2026-11-21)** that should be captured as ADRs when the related work starts. They are not agent decisions.

| Topic | Confirmed position | Source |
|---|---|---|
| Hosting | Self-hosted application, authentication, PostgreSQL, object storage | Product owner, 2026-11-21 |
| Importer | Keep the Python importer and its SQLite data; new app consumes its output | Product owner, 2026-11-21 |
| Schema | Old SQLite schema must not dictate the PostgreSQL design | Product owner, 2026-11-21 |
| Accounts | Parent registers; children join only by email invitation and set their own password | Product owner, 2026-11-21 |
| Language | English first; design for future multilingual support | Product owner, 2026-11-21 |
| Payments | Payment-ready architecture, no payment integration initially | Product owner, 2026-11-21 |
| Content | No original PDF access for students; public content needs rights and admin approval | Product owner, 2026-11-21 |

Choices present in the scaffold but **never recorded as decisions** (treat as provisional): Next.js 14 App Router, Drizzle ORM, iron-session, MinIO, Caddy, Tailwind. (Redis and bcrypt were settled by ADR 0004 and 0003.)
