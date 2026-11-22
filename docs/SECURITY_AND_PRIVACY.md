# Security and Privacy

Last reviewed: 2026-11-21. This is an engineering document, not legal advice. Legal review is required before launch.

## 1. Implemented vs planned (updated 2026-11-21, T-301)

| Control | State |
|---|---|
| Password hashing | **Implemented.** argon2id, OWASP parameters (`src/lib/auth/password.ts`). |
| Sessions | **Implemented.** Random 256-bit token in an iron-session cookie (httpOnly, SameSite=Lax, Secure in production, 7 days). Database stores only the SHA-256 hash (`sessions.token_hash`). Sign-out deletes the row. Updated 2026-11-21 (T-306): the session ends after 7 days without activity, or 30 days with "Keep me signed in"; each request moves the end forward (at most one database write per hour); the remember choice is sealed in the cookie; the cookie lives up to 30 days and the database decides. A password reset deletes all sessions. Updated 2026-11-21 (T-307): `src/middleware.ts` re-seals the cookie at most once a day on page requests, so an active user keeps a valid cookie; it never decides validity and does nothing if the cookie is missing, tampered or the secret is unavailable. |
| Session secret | **Implemented.** Fails closed if `SESSION_SECRET` is missing or under 32 characters. |
| Email verification | **Implemented.** Single-use 24-hour link; token stored as a hash; confirmation needs a button press so link scanners cannot use it. |
| Account enumeration | **Mitigated.** Registration and "resend link" answer the same way for known and unknown emails; sign-in uses one error for wrong password and unknown email, with a dummy hash to equalise timing. |
| Rate limiting | **Implemented in PostgreSQL** (`rate_limits`): register 5/hour per IP, sign-in 5/minute per email and 20/minute per IP, resend 3/hour per email, verify 20/hour per IP. Per-IP limits need `TRUST_PROXY=true` behind Caddy. |
| CSRF | **Implemented** through Next.js Server Actions (Origin must match Host) plus SameSite=Lax cookies. |
| Input validation | **Implemented** with Zod for auth forms (`src/lib/auth/validation.ts`). |
| Error handling | **Implemented.** Users see generic messages; logs record error name and code only, never emails, names or form values. |
| Security headers | Set in `next.config.js` (X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy). |
| CSP | Only a commented block in `Caddyfile`. Not active. Updated 2026-11-22 (T-704): **set in `next.config.js`** for every page: everything from the site's own address, inline scripts and styles allowed (Next.js needs them), `unsafe-eval` only in development, `frame-ancestors 'none'`, `object-src 'none'`. Caddy adds HSTS in production. |
| Password reset, remember-me | Not implemented (outside T-301). |

## 2. Accounts and children

- Parents self-register and verify email.
  - Note 2026-11-22 (T-705, ADR 0016): during the pilot email is off (`MAIL_TRANSPORT=off`) and sign-up needs a code an admin made (`SIGNUP_MODE=invite`). A parent with a valid code is confirmed without an email. Codes are stored only as a hash, work once and expire; the code is checked before the email, so a visitor without one cannot learn whether an address is registered.
  - Child join links are shown once to the parent instead of emailed.
  - Password reset with email off: an admin looks one account up by email and makes a one-time link valid for 24 hours (not for admin accounts). Each link is audited (`user.password_reset_link`). This lets an admin take over a family account; accepted for a small pilot (KI-100).
- Children cannot self-register. A child account exists only after a parent invites the child's email and the child accepts and sets a password.
- The parent is the consenting adult for the child's data. Record consent per purpose with a consent-form version (KI-030).
- Collect the minimum about children: name or display name, email used for the invitation, grade, learning activity. No photos, no location, no free-text profile.
- No date of birth is collected in the initial release (ADR 0009, data minimisation). Every pupil in P1 to P6 is treated as a child needing parental consent.

## 2a. Consent lifecycle (ADR 0009)

> **Needs professional Indonesian legal review before launch.** This is an engineering design, not legal advice, and the platform does not claim compliance with UU PDP or any other law until that review is done. Periods marked [LEGAL] are placeholders.

Implementation status (2026-11-21): **designed, not implemented** (it ships with child invitations, T-302, and a later withdrawal task). Supporting columns exist: `parental_consent.status` (`pending`, `granted`, `revoked`), `granted_at`, `revoked_at`, `consent_form_version`.

**States:** pending (invited, no consent) → granted (child can use the app) → withdrawn (`revoked`) → either restored by the parent during the grace period or deleted at its end.

**Granting:** the parent who sent the invitation gives consent per purpose (data collection, learning analytics, progress reports), recorded with the exact form version, time, IP and user agent. The child cannot sign in before consent is granted.

**Who can withdraw:** the consenting parent, from the parent dashboard, after re-entering their password. An admin may record a withdrawal received in writing.

**Effect of withdrawal**

| Area | What happens |
|---|---|
| Active sessions | All of the child's sign-in sessions are deleted at once, so the child is signed out everywhere. In-progress practice and exam sessions are marked `abandoned`. |
| Child account access | The child account is disabled (`users.is_active = false`). Sign-in shows a neutral message asking the child to talk to their parent. |
| Personal data | Kept unchanged but inaccessible for a grace period of 30 days [LEGAL] so an accidental withdrawal can be undone. At the end, the child's account, profile and identifying data are deleted. |
| Learning history | Deleted with the personal data at the end of the grace period. Only anonymised aggregates with no link to the child (for example, how often a question is answered correctly) may remain. |
| Deletion requests | A parent can ask for immediate deletion instead of waiting out the grace period. It is completed within [LEGAL] days and confirmed by email. |
| Legally required retention | The consent and withdrawal records themselves (who, when, which form version) and security audit logs are kept as evidence for a period set by legal review [LEGAL], with no learning data attached. |

**Restoring:** during the grace period the parent can grant consent again, which re-enables the account with its history intact.

## 3. Indonesia-first privacy considerations

The platform processes children's personal data in Indonesia. Relevant framework (to be confirmed by counsel):

- **UU No. 27 Tahun 2022 (Personal Data Protection Law, "UU PDP").** Children's data is specific (sensitive) personal data; processing requires consent from parents or guardians. Data subject rights include access, correction, deletion, withdrawal of consent, and objection to automated decision-making. Breach notification duties apply.
- Implementing regulations and any sectoral rules (education, electronic systems operator registration under PP 71/2019 and Kominfo/Komdigi rules) need legal confirmation. UNVERIFIED which apply.
- Data residency: self-hosting allows hosting in Indonesia; record the hosting location decision as an ADR.
- COPPA (US) is a useful benchmark only (the existing spec misspells it as "COPRA").

Engineering implications:
- Consent records are append-only and versioned.
- Deletion and export flows for a child, triggered by the parent.
- Analytics shown to parents must not profile children beyond learning progress. Adaptive difficulty is automated processing; explain it in plain language.
- Audit log for admin access to child data.
- Backups encrypted; retention periods defined and enforced.

## 4. Content protection

- Original PDFs are never served to students (see `CONTENT_RIGHTS.md`).
- Answer keys stay server-side until submission.
- `questions.source_file_path` must not reach student-facing queries (KI-023).

## 5. Secrets

- `.env` is gitignored. Never print or commit values. `.env.example` holds placeholders only.
- The importer `.env` holds an AI gateway key; it stays in the importer.
