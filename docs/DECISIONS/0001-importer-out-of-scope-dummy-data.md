# 0001: Importer is out of scope; web app uses dummy data

- Status: Accepted
- 2026-11-22: partly superseded by [0014](0014-import-jismo-papers-for-pilot.md). olympico may now import Question Packs through a read-only bridge; the importer itself and its data stay untouched.
- Date: 2026-11-21
- Decided by: product owner

## Context
The Python importer (`../jismo-paper-importer`) works and holds the only real question data, but its data is not version-controlled. The web app is the priority.

## Decision
Do not work on the importer or its data (no edits, no backup task, no bridge yet). The web app uses clearly labeled dummy data wherever real content is needed.

## Consequences
- Seed/dummy questions must be original placeholder content, not copied from JISMO papers, and marked as dummy in the data (e.g. a `is_sample` flag or a dedicated seed source).
- KI-002 (importer data has no backup) stays open as a known risk, owned by the user.
- MASTER_PLAN phase 3 (importer bridge) is deferred.
