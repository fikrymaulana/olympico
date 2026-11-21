/**
 * Password hashing with argon2id (ADR 0003).
 *
 * Parameters follow the OWASP Password Storage Cheat Sheet minimum for
 * argon2id: 19 MiB memory, 2 iterations, 1 degree of parallelism.
 * Parameters are stored inside each hash, so raising them later still
 * verifies older hashes; use needsRehash() to upgrade on next login.
 */

import argon2 from 'argon2';

export const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456, // KiB
  timeCost: 2,
  parallelism: 1,
} as const;

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    // Malformed or non-argon2 hash: treat as a failed match, never throw to callers.
    return false;
  }
}

export function needsRehash(hash: string): boolean {
  return argon2.needsRehash(hash, ARGON2_OPTIONS);
}
