/**
 * Secret tokens (sessions, email verification, password reset).
 *
 * The raw token goes to the user (cookie or emailed link) and is never stored.
 * The database keeps only its SHA-256 hash, so a database leak cannot be used
 * to hijack sessions or confirm emails (KI-052). 32 random bytes = 256 bits,
 * so a fast hash is appropriate here (unlike passwords).
 */

import { createHash, randomBytes } from 'node:crypto';

export function generateToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}
