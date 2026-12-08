/**
 * The sealed session cookie: name, lifetime and the daily refresh (KI-091).
 *
 * Edge-safe (used by middleware): no database, no Node-only imports.
 *
 * The cookie holds the session token and the "Keep me signed in" choice,
 * sealed with SESSION_SECRET. It lives COOKIE_TTL_DAYS; middleware re-seals it
 * at most once per REFRESH_AFTER_HOURS while the person keeps using Olympico, so
 * an active user is not signed out just because the cookie was set long ago.
 * Whether the session is still valid is decided by the database, never here.
 */

import { sealData, unsealData } from 'iron-session';

export const SESSION_COOKIE_NAME = 'jismo_session';
export const COOKIE_TTL_DAYS = 30;
export const COOKIE_TTL_SECONDS = COOKIE_TTL_DAYS * 24 * 60 * 60;
export const REFRESH_AFTER_HOURS = 24;

// `remember` is sealed with the token, so the browser cannot switch it on.
export type CookieData = { token?: string; remember?: boolean; issuedAt?: number };

/**
 * A freshly sealed cookie value when the cookie is valid and was issued more
 * than REFRESH_AFTER_HOURS ago (or before issue dates were recorded), else null.
 */
export async function refreshedCookieValue(sealed: string | undefined, password: string, now = Date.now()): Promise<string | null> {
  if (!sealed) return null;
  let data: CookieData;
  try {
    data = await unsealData<CookieData>(sealed, { password, ttl: COOKIE_TTL_SECONDS });
  } catch {
    return null;
  }
  if (!data.token) return null; // expired, tampered or empty: nothing to keep alive
  if (data.issuedAt && now - data.issuedAt < REFRESH_AFTER_HOURS * 3600_000) return null;
  return sealData({ ...data, issuedAt: now }, { password, ttl: COOKIE_TTL_SECONDS });
}
