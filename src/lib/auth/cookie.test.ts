// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { sealData, unsealData } from 'iron-session';
import { COOKIE_TTL_SECONDS, refreshedCookieValue, REFRESH_AFTER_HOURS, type CookieData } from './cookie';

const password = 'test-secret-that-is-at-least-32-characters-long';
const HOUR = 3600_000;
const seal = (data: CookieData) => sealData(data, { password, ttl: COOKIE_TTL_SECONDS });
const open = (value: string) => unsealData<CookieData>(value, { password, ttl: COOKIE_TTL_SECONDS });

describe('daily session cookie refresh', () => {
  it('leaves a cookie issued less than a day ago alone', async () => {
    const now = Date.now();
    const cookie = await seal({ token: 'abc', remember: true, issuedAt: now - 2 * HOUR });
    expect(await refreshedCookieValue(cookie, password, now)).toBeNull();
  });

  it('re-seals an older cookie with the same token and choice and a new issue time', async () => {
    const now = Date.now();
    const cookie = await seal({ token: 'abc', remember: true, issuedAt: now - (REFRESH_AFTER_HOURS + 1) * HOUR });
    const fresh = await refreshedCookieValue(cookie, password, now);
    expect(fresh).not.toBeNull();
    expect(await open(fresh!)).toEqual({ token: 'abc', remember: true, issuedAt: now });
  });

  it('refreshes cookies from before issue times were recorded', async () => {
    const cookie = await seal({ token: 'abc' });
    expect(await open((await refreshedCookieValue(cookie, password))!)).toMatchObject({ token: 'abc' });
  });

  it('ignores missing, empty, tampered and wrongly sealed cookies', async () => {
    expect(await refreshedCookieValue(undefined, password)).toBeNull();
    expect(await refreshedCookieValue(await seal({}), password)).toBeNull();
    const cookie = await seal({ token: 'abc' });
    expect(await refreshedCookieValue(`${cookie.slice(0, -4)}AAAA`, password)).toBeNull();
    expect(await refreshedCookieValue(cookie, 'another-secret-that-is-also-32-characters-long')).toBeNull();
  });

  it('cannot turn "Keep me signed in" on', async () => {
    const cookie = await seal({ token: 'abc', remember: false });
    expect((await open((await refreshedCookieValue(cookie, password))!)).remember).toBe(false);
  });
});
