# 0014: Use imported JISMO papers for the first pilot

- Status: Accepted
- Date: 2026-11-22
- Decided by: product owner
- Supersedes: the "importer out of scope, use dummy data" part of ADR 0001. ADR 0002 (rights gate) stays in force.

## Context
Real users need questions. Sample questions are development-only, admins cannot create questions from scratch, and the importer already turns JISMO PDFs into reviewed Question Packs.

## Decision
- olympico gets a read-only bridge that imports Question Packs (the importer's `question-pack/` export) into PostgreSQL. The importer itself is not changed, and its SQLite database and `output/` folder are never written to (AGENTS.md rule 8).
- Imported questions arrive as drafts linked to their source paper. Students see them only when a current rights grant for the paper exists (ADR 0002, T-602b screens) and an admin has checked the answer and published the question.
- Cropped question images go to students only with those same conditions. Original PDFs never do.

## Other owner answers recorded the same day
- Hosting: a server the owner provides (VPS or cloud, with a domain).
- Email: no SMTP account yet; the launch checklist will suggest options.
- First users: a small invited pilot of families.
- Deferred until after launch: T-303 consent withdrawal, admin second factor (KI-084).

## Consequences
- The importer's current export has 42 questions from one paper with no known answers and no topics, so admins must enter answers and topics before publishing.
- Before students see anything, the owner records a rights grant with evidence for each paper.
- The consent wording and privacy notice are still drafts without legal review (ADR 0009). An invited pilot keeps that risk small; no compliance is claimed.
