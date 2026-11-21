// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword, needsRehash } from './password';

describe('password hashing (argon2id)', () => {
  it('produces an argon2id hash with the configured parameters', async () => {
    const hash = await hashPassword('Correct horse 1');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(hash).toContain('m=19456,t=2,p=1');
    expect(needsRehash(hash)).toBe(false);
  });

  it('verifies the right password and rejects a wrong one', async () => {
    const hash = await hashPassword('Correct horse 1');
    expect(await verifyPassword('Correct horse 1', hash)).toBe(true);
    expect(await verifyPassword('correct horse 1', hash)).toBe(false);
  });

  it('salts each hash', async () => {
    expect(await hashPassword('same')).not.toBe(await hashPassword('same'));
  });

  it('returns false instead of throwing on a malformed hash', async () => {
    expect(await verifyPassword('anything', 'not-a-hash')).toBe(false);
  });
});
