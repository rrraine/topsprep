import { describe, expect, it } from 'vitest';
import { buildRefreshTokenCookieOptions } from './auth.constant.js';

describe('buildRefreshTokenCookieOptions', () => {
  it('has no max-age by default, which is what a clearCookie call needs', () => {
    expect(buildRefreshTokenCookieOptions(true)).not.toHaveProperty('maxAge');
  });

  it('persists for the token lifetime when one is given, so it survives closing the browser', () => {
    expect(buildRefreshTokenCookieOptions(true, undefined, '7d').maxAge).toBe(
      7 * 24 * 60 * 60 * 1000,
    );
  });

  it('stays httpOnly, SameSite=Strict and scoped to the refresh route', () => {
    expect(buildRefreshTokenCookieOptions(true, 'example.com', '7d')).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      domain: 'example.com',
      path: '/api/v1/auth/refresh',
    });
  });
});
