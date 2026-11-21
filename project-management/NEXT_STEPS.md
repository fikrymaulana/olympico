# Next Steps

Updated 2026-11-21.

## Recommended next task

**Phase 1, T-101 + T-102 + T-103: protect the work, then make the scaffold compile.**

1. T-101: `git init` olympico and commit the current state unchanged, so every later change is reviewable and reversible. (Needs your approval to commit.)
2. T-102: copy the importer's `data/jismo.db` and `output/` to a backup location you choose. They are gitignored and currently have no backup.
3. T-103: fix the build blockers (missing `drizzle-zod`, drizzle 0.31 index syntax, minio typing, ESLint plugin) with no behavior change, then re-run the baseline and record results.

Why first: everything after this changes code. Without git, a bad edit is unrecoverable; without a compiling baseline, no later test result means anything.

Why not schema redesign first: it is the larger decision and needs your answers below. It is the task after this one (T-201 to T-205).

## Decisions needed from the user

1. **Git:** may I `git init` olympico and make an initial commit? Should `JISMO/` (241 MB of source PDFs) be excluded from git? (Recommended: exclude.)
2. **Backup location** for importer data.
3. **Publication rights:** do you hold rights to publish questions from any JISMO papers? From whom? This gates what can be shown publicly.
4. **Science scope:** there are no Science P1 papers. Is Science P1 out of scope, or will content come from elsewhere?
5. **Bilingual papers:** MA1 has English and Indonesian versions. Import both as translations of one question, or English only for now?
6. **Hashing:** argon2id (recommended for new systems) or bcrypt?
7. **Redis:** the scaffold uses Redis, which is not in the confirmed requirements. Keep it, or use PostgreSQL for jobs and rate limits to reduce moving parts?
8. **Anti-Slop mode:** DURING (apply while building) or AFTER (audit when finished)?
9. **Visual direction:** there is no real JISMO visual identity on record (see `DESIGN.md`). Do you have brand guidance, a logo, or references?
