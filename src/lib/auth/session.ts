/**
 * Session Authentication
 * 
 * Secure session-based authentication using iron-session.
 * Implements CSRF protection and secure cookie handling.
 */

import { getIronSession, SessionOptions, IronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { db } from '../db';
import { sessions, users } from '../db/schema';
import { eq } from 'drizzle-orm';
import { randomBytes } from 'crypto';
import bcrypt from 'bcrypt';

// Session interface
export interface SessionData {
  userId: string;
  email: string;
  role: string;
  firstName: string;
  lastName: string;
  sessionId: string;
  csrfToken: string;
}

// Default session data
const defaultSession: SessionData = {
  userId: '',
  email: '',
  role: '',
  firstName: '',
  lastName: '',
  sessionId: '',
  csrfToken: '',
};

// Session configuration
export const sessionOptions: SessionOptions = {
  password: process.env.SESSION_SECRET || 'complex_password_at_least_32_characters_long',
  cookieName: 'jismo_session',
  cookieOptions: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7, // 1 week
    path: '/',
  },
};

// Get current session
export async function getSession(): Promise<IronSession<SessionData>> {
  const cookieStore = await cookies();
  return getIronSession<SessionData>(cookieStore, sessionOptions);
}

// Create session for user
export async function createSession(userId: string): Promise<string> {
  const session = await getSession();
  const sessionId = randomBytes(32).toString('hex');
  const csrfToken = randomBytes(32).toString('hex');
  
  // Get user data
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
  });
  
  if (!user) {
    throw new Error('User not found');
  }
  
  // Create session record in database
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7); // 7 days
  
  await db.insert(sessions).values({
    userId,
    token: sessionId,
    expiresAt,
  });
  
  // Set session cookie
  session.userId = userId;
  session.email = user.email;
  session.role = user.role;
  session.firstName = user.firstName;
  session.lastName = user.lastName;
  session.sessionId = sessionId;
  session.csrfToken = csrfToken;
  
  await session.save();
  
  return sessionId;
}

// Destroy session
export async function destroySession(): Promise<void> {
  const session = await getSession();
  
  // Delete session from database
  if (session.sessionId) {
    await db.delete(sessions).where(eq(sessions.token, session.sessionId));
  }
  
  // Clear session cookie
  session.destroy();
}

// Validate session
export async function validateSession(): Promise<SessionData | null> {
  const session = await getSession();
  
  if (!session.sessionId) {
    return null;
  }
  
  // Check if session exists in database
  const dbSession = await db.query.sessions.findFirst({
    where: eq(sessions.token, session.sessionId),
  });
  
  if (!dbSession || dbSession.expiresAt < new Date()) {
    await destroySession();
    return null;
  }
  
  return session;
}

// Generate CSRF token
export function generateCsrfToken(): string {
  return randomBytes(32).toString('hex');
}

// Validate CSRF token
export function validateCsrfToken(token: string): Promise<boolean> {
  return new Promise((resolve) => {
    getSession().then((session) => {
      resolve(session.csrfToken === token);
    });
  });
}

// Password hashing utilities
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
