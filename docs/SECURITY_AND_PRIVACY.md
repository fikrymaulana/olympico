# Security and Privacy

Last reviewed: 2026-11-21. This is an engineering document, not legal advice. Legal review is required before launch.

## 1. Implemented vs planned

| Control | State on 2026-11-21 |
|---|---|
| Password hashing | Helper exists (bcrypt, cost 12) in `src/lib/auth/session.ts`; unused. Native module not built in recovery install. |
| Sessions | iron-session cookie + DB session row helpers exist; unused. Falls back to a hard-coded secret if `SESSION_SECRET` is missing (KI-020). |
| CSRF | Token generated, never enforced (KI-021). |
| Rate limiting | Not implemented. |
| Input validation (Zod) | Not implemented. |
| Security headers | Set in `next.config.js` (X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy). |
| CSP | Only a commented block in `Caddyfile`. Not active. |
| Object storage privacy | Buckets intended private with presigned URLs; unverified. |

The README "Security Features" list describes intent, not current state.

## 2. Accounts and children

- Parents self-register and verify email.
- Children cannot self-register. A child account exists only after a parent invites the child's email and the child accepts and sets a password.
- The parent is the consenting adult for the child's data. Record consent per purpose with a consent-form version (KI-030).
- Collect the minimum about children: name or display name, email used for the invitation, grade, learning activity. No photos, no location, no free-text profile.
- Decide whether date of birth is collected; if it is, justify it (age-appropriate consent) and protect it.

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
