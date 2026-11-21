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

No ADRs have been written yet. The items below are **confirmed requirements from the product owner (2026-11-21)** that should be captured as ADRs when the related work starts. They are not agent decisions.

| Topic | Confirmed position | Source |
|---|---|---|
| Hosting | Self-hosted application, authentication, PostgreSQL, object storage | Product owner, 2026-11-21 |
| Importer | Keep the Python importer and its SQLite data; new app consumes its output | Product owner, 2026-11-21 |
| Schema | Old SQLite schema must not dictate the PostgreSQL design | Product owner, 2026-11-21 |
| Accounts | Parent registers; children join only by email invitation and set their own password | Product owner, 2026-11-21 |
| Language | English first; design for future multilingual support | Product owner, 2026-11-21 |
| Payments | Payment-ready architecture, no payment integration initially | Product owner, 2026-11-21 |
| Content | No original PDF access for students; public content needs rights and admin approval | Product owner, 2026-11-21 |

Choices present in the scaffold but **never recorded as decisions** (treat as provisional): Next.js 14 App Router, Drizzle ORM, iron-session, Redis, MinIO, Caddy, Tailwind, both bcrypt and argon2 as dependencies.
