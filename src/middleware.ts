/**
 * Keeps an active person's session cookie from running out (KI-091).
 *
 * Server components cannot set cookies, so the daily re-seal happens here.
 * This never decides who is signed in: the database still ends a session
 * after 7 days without activity (or 30 with "Keep me signed in").
 * Any failure here (for example a missing secret) leaves the request alone.
 */

import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE_TTL_SECONDS, refreshedCookieValue, SESSION_COOKIE_NAME } from '@/lib/auth/cookie';
import { getSessionSecret } from '@/lib/auth/config';

export async function middleware(request: NextRequest) {
  if (request.method !== 'GET') return NextResponse.next();
  const current = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!current) return NextResponse.next();
  try {
    const value = await refreshedCookieValue(current, getSessionSecret());
    if (!value) return NextResponse.next();
    const response = NextResponse.next();
    response.cookies.set(SESSION_COOKIE_NAME, value, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: COOKIE_TTL_SECONDS - 60, // same as iron-session: a minute short of the seal's lifetime
    });
    return response;
  } catch {
    return NextResponse.next();
  }
}

export const config = {
  // Pages only: not static files, images or the health check.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/health).*)'],
};
