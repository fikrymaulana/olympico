/**
 * Auth configuration read from the environment.
 *
 * Fails closed: a missing or weak secret is a startup error, never a silent
 * fallback to a value that is the same on every install (KI-020).
 */

const MIN_SECRET_LENGTH = 32; // iron-session requires at least 32 characters.

export function getSessionSecret(env: Record<string, string | undefined> = process.env): string {
  const secret = env.SESSION_SECRET;
  if (!secret || secret.trim().length < MIN_SECRET_LENGTH) {
    throw new Error(
      `SESSION_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters. ` +
        'Generate one with: openssl rand -base64 32',
    );
  }
  return secret;
}

/** Sign-up needs a code from an admin unless SIGNUP_MODE=open (ADR 0016, T-705). */
export function signupNeedsInvite(env: Record<string, string | undefined> = process.env): boolean {
  return (env.SIGNUP_MODE ?? '').trim().toLowerCase() !== 'open';
}
