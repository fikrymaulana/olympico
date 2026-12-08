# 0017: The app is called Olympico

- Status: Accepted
- Date: 2026-12-08
- Decided by: product owner

## Context
The app was called "JISMO", which is also the name of the competition whose
past papers supply the questions. One name for both made it unclear whether a
text meant the app or the competition.

## Decision
- The app's name is **Olympico**: the wordmark, page titles, page text, emails
  and messages, the README, and comments in deployment files.
- **JISMO** stays wherever it means the competition or its papers: paper names,
  "no JISMO paper content", rights evidence examples, schema comments about
  JISMO question formats, the separate `jismo-paper-importer` tool, and test
  data about papers.
- Internal names stay as they are, so existing databases and servers keep
  working: database and user `jismo`, the importer's name, file paths.

## Consequences
- Older documents (ADRs, task notes, status history) still say JISMO where
  they meant the app. They are history and are not rewritten; AGENTS.md and
  DESIGN.md carry a dated note.
- Renaming the database or Docker volumes later would need a migration plan
  and owner approval.
