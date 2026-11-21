# 0012: Sign-up with a registered email shows an error

- Status: Accepted
- Date: 2026-11-21
- Decided by: product owner (answer to KI-058)

## Context
T-301 answered a sign-up with an already-registered email exactly like a new sign-up and emailed the address owner, so a visitor could not learn which emails have accounts. The specification (US-1.1.1 #6) asks for a clear error instead.

## Decision
Refuse the sign-up and say so: "We could not register this email address because it already has a JISMO account. Sign in instead, or use "Forgot your password?" on the sign-in page." This applies to any existing account (parent, student or admin, confirmed or not). No email is sent.

## Consequences
- A visitor can find out whether an email address has a JISMO account. The existing limit of 5 sign-up attempts per hour per connection slows anyone checking many addresses.
- Someone who signed up but lost the confirmation email gets the error; signing in with their password offers "Send a new link".
- Resend, sign-in and password reset still answer the same way whether or not an account exists.
