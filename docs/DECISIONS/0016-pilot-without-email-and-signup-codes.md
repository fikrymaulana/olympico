# 0016: Pilot without email; one sign-up code per family

- Status: Accepted
- Date: 2026-11-22
- Decided by: product owner (answers to the T-705 questions); design by Claude Code

## Context
The owner has no SMTP account (ADR 0014). The app used email for three things:
confirming a parent's address at sign-up, password reset, and child
invitations. In production it also refused to sign anyone in without SMTP
settings (KI-097). The first users are a small invited pilot, so sign-up must
be limited to invited families.

## Decision
- **Email can be turned off** with `MAIL_TRANSPORT=off`, allowed in
  production. The mailer is built only when a message is sent, so sign-in
  never depends on email settings.
- **Sign-up codes.** With `SIGNUP_MODE=invite` (the default) a parent needs a
  code an admin made for their family. One code per family; it works once;
  it expires after 7, 14 or 30 days; admins can cancel it. Only a hash is
  stored and the admin sees the code once. The code is checked before
  anything else, so a visitor without one learns nothing, not even whether
  an email is registered.
- **With email off:**
  - a parent who signs up with a valid code is confirmed at once and signed in;
  - after adding a child, the parent sees the child's join link once and opens
    it on the child's device;
  - "Forgot your password?" tells people to ask whoever invited them; an admin
    looks the account up by email (one at a time, no list of families) and
    makes a one-time reset link that works for 24 hours. Admin accounts are
    still reset only on the server.
- Turning email on later (`MAIL_TRANSPORT=smtp`) restores the email flows;
  codes and admin reset links keep working.

## Consequences
- An email address typed wrongly at sign-up is not caught. The address is
  only a sign-in name during the pilot; an admin can still help.
- An admin can make a reset link for any parent or student, and so could take
  over that account. Every link made is written to `audit_logs` with the
  admin's account. Acceptable for a small pilot run by the owner's team;
  revisit before opening sign-up widely.
- Codes and join links travel through whatever channel the owner uses (for
  example WhatsApp). Each works once and expires, which limits the damage if
  one is forwarded.
