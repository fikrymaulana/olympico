// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { getSessionSecret } from './config';

describe('getSessionSecret', () => {
  it('throws when SESSION_SECRET is missing', () => {
    expect(() => getSessionSecret({})).toThrow(/SESSION_SECRET/);
  });

  it('throws when SESSION_SECRET is shorter than 32 characters', () => {
    expect(() => getSessionSecret({ SESSION_SECRET: 'short' })).toThrow();
  });

  it('rejects the .env.example placeholder', () => {
    expect(() =>
      getSessionSecret({ SESSION_SECRET: 'your_session_secret_here' }),
    ).toThrow();
  });

  it('returns a secret of 32 or more characters', () => {
    const secret = 'a'.repeat(32);
    expect(getSessionSecret({ SESSION_SECRET: secret })).toBe(secret);
  });
});
