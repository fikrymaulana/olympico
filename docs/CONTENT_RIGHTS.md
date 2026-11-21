# Content Rights

Last reviewed: 2026-11-21. Not legal advice.

## 1. Current position

- `JISMO/` in this repo holds 69 PDFs and 1 DOCX of JISMO past and practice papers (Mathematics MA1 to MA6, Science P2 to P6).
- **The publication rights for these papers are unknown.** No license, permission letter, or agreement was found in either codebase.
- The importer's own docs already say: do not commit source PDFs or generated packs unless you have the right to redistribute them. Its `.gitignore` excludes `tests/fixtures/*.pdf`, `data/`, and `output/`.

Until rights are confirmed, treat all JISMO content as **not publishable**. Local development and admin review are fine; public or student-facing release is not.

## 2. Rules (from confirmed requirements)

1. Students never get access to original PDFs: no download, no embed, no link, no presigned URL.
2. A question is visible to students only when **both** are true:
   - publication rights are recorded for its source (who granted them, scope, date, evidence reference), and
   - a platform administrator has approved it for publication.
3. AI-generated material (hints, explanations, tutorials) is shown only after human approval, and never alters the verified answer. This matches the importer's existing rule.
4. Cropped question images derived from a paper inherit that paper's rights status.

## 3. Data model requirements (not yet in schema, KI-040)

Per source paper (or per publisher agreement):
- rights holder, grant type (owned, licensed, permission, unknown), scope (internal review, students of a given program, public), valid from/to, evidence reference (document stored privately), recorded by, recorded at.

Per question:
- publication status (`draft`, `in_review`, `approved`, `published`, `withdrawn`), approved by, approved at, reason for withdrawal.

Published content is the intersection: rights scope allows it AND status is `published`.

## 4. Open questions for the product owner

- Who owns JISMO papers, and has permission been granted to use them on this platform?
- Are the "Practice Paper" files under different terms from past exam papers?
- Is the Indonesian-language edition covered by the same rights as the English edition?
