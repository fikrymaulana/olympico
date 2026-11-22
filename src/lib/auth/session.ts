/**
 * Session cookie handling for Next.js (server only).
 *
 * The cookie holds only a random session token, sealed with iron-session
 * using SESSION_SECRET (fails closed if missing or weak, KI-020). The
 * database keeps only the token's hash (KI-052). Cookie: httpOnly,
 * SameSite=Lax, Secure in production. The cookie lives 30 days and
 * src/middleware.ts renews it daily while the person is active; the database
 * decides when the session really ends (7 days without activity, or 30 with
 * "Keep me signed in", US-1.1.2).
 *
 * CSRF: state changes go through Server Actions, which Next.js only accepts
 * when the Origin header matches the host; SameSite=Lax adds a second layer.
 */

import 'server-only';
import { getIronSession, type SessionOptions } from 'iron-session';
import { cookies, headers } from 'next/headers';
import { getDb } from '../db';
import { appMailer } from '../email/mailer';
import { getSessionSecret, signupNeedsInvite } from './config';

import {
  createSession,
  getSessionUser,
  revokeSession,
  type AuthContext,
  type RequestMeta,
  type SessionUser,
} from './service';

export { hashPassword, verifyPassword } from './password';

import { COOKIE_TTL_SECONDS, SESSION_COOKIE_NAME, type CookieData } from './cookie';

export const getSessionOptions = (): SessionOptions => ({
  password: getSessionSecret(),
  cookieName: SESSION_COOKIE_NAME,
  ttl: COOKIE_TTL_SECONDS,
  cookieOptions: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  },
});

export function getAuthContext(): AuthContext {
  return {
    db: getDb(),
    mailer: appMailer(),
    inviteRequired: signupNeedsInvite(),
    appUrl: process.env.APP_URL || 'http://localhost:3000',
  };
}

/**
 * Client address for rate limiting. Behind the Caddy proxy set TRUST_PROXY=true
 * so the forwarded address is used; otherwise all requests share one key,
 * which is the safe default (a client cannot spoof its way past the limit).
 */
export function getRequestMeta(): RequestMeta {
  const h = headers();
  const forwarded = process.env.TRUST_PROXY === 'true' ? h.get('x-forwarded-for')?.split(',')[0]?.trim() : undefined;
  return { ip: forwarded || 'direct', userAgent: h.get('user-agent') ?? undefined };
}

async function getCookieSession() {
  return getIronSession<CookieData>(cookies(), getSessionOptions());
}

export async function startSession(userId: string, options: { remember?: boolean } = {}): Promise<void> {
  const remember = Boolean(options.remember);
  const { token } = await createSession(getAuthContext(), userId, getRequestMeta(), { remember });
  const session = await getCookieSession();
  session.token = token;
  session.remember = remember;
  session.issuedAt = Date.now(); // middleware re-seals the cookie daily from here (KI-091)
  await session.save();
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const session = await getCookieSession();
  return getSessionUser(getAuthContext(), session.token, { remember: Boolean(session.remember) });
}

export async function endSession(): Promise<void> {
  const session = await getCookieSession();
  await revokeSession(getAuthContext(), session.token);
  session.destroy();
}
