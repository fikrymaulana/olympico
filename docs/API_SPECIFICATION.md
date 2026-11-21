# API Specification

Last reviewed: 2026-11-21.

## Status

| Endpoint | Implemented | Verified |
|---|---|---|
| `GET /api/health` | Yes (`src/app/api/health/route.ts`) | Builds; not run against a live database |
| Parent registration, email verification, resend link, sign-in, sign-out | Yes, as **Server Actions** in `src/app/(auth)/actions.ts` calling `src/lib/auth/service.ts` (not REST endpoints) | Service: 17 tests on PGlite. Browser: non-database paths only (`anti-slop/gate-002-2026-11-21.md`) |
| Everything else | No | n/a |

## Planned API

The detailed planned endpoints are in `docs/PRODUCT_SPECIFICATION.md` section 2 (Authentication, Family, Question Bank, Practice, Mock Exam, Analytics, Admin). That section was written before the confirmed requirements of 2026-11-21 and has known gaps:

- No endpoints for year-based or subject-only practice, quiz length choice (5/10/20/30), feedback timing, hints and tutorials, exam pause rules, or exam review modes.
- No content-rights or publication-approval endpoints for admins.
- Practice mode values in section 2.4 (`random`, `topic`, `adaptive`, `weak`) differ from the schema enum (`topic_practice`, `random_practice`, `adaptive_practice`, `review_mode`).

Reconciled on 2026-11-21: see "Reconciliation" at the top of `docs/PRODUCT_SPECIFICATION.md`. Use the schema enums (`practice_mode`, `difficulty_mode`, `feedback_mode`, `exam_kind`, `exam_pause_policy`, `exam_review_mode`) as the API values; the endpoint bodies in spec section 2 still need updating when each endpoint is built.

## Rules that apply to every endpoint (from confirmed requirements)

- Answer keys and explanations are never sent to a student before the response is submitted (or before the session ends, when feedback is end-of-session). This covers REST, server actions, RSC props, and error messages.
- No endpoint returns an original PDF, a PDF path, or a presigned URL to a PDF for student or parent roles.
- Questions are returned to students only when published, rights-cleared, and admin-approved.
- Child accounts are created only by accepting an invitation; there is no student self-registration endpoint.
- Every state-changing request is authenticated, authorized by role and family membership, and CSRF-protected.
- Responses use the error format in `PRODUCT_SPECIFICATION.md` Appendix A.
