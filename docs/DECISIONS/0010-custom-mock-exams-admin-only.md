# 0010: Custom mock exams are created by platform administrators only

- Status: Accepted
- Date: 2026-11-21
- Decided by: product owner

## Decision
In the initial release only platform administrators create custom mock exams. Parents may get this in a later release after separate product approval.

## Consequences
`exam_papers.created_by` stays a plain user reference; the restriction is enforced by authorisation in the service layer (admin role required), not by the schema, so enabling parents later needs no migration.
