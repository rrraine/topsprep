import type { CookieOptions } from 'express';

export const BCRYPT_SALT_ROUNDS = 10;

export const REFRESH_TOKEN_COOKIE_NAME = 'refreshToken';

const REFRESH_TOKEN_COOKIE_PATH = '/api/v1/auth/refresh';

/**
 * @description Builds the refresh-token cookie options from validated runtime config, per
 * docs/ARCHITECTURE.md §9 (httpOnly/Secure/SameSite=Strict, never client-readable storage,
 * scoped to the refresh route only to minimize the cookie's exposure surface).
 * @param secure - `Secure` flag value — `AppConfigService#cookieSecure` (COOKIE_SECURE env var).
 * @param domain - Cookie domain — `AppConfigService#cookieDomain` (COOKIE_DOMAIN env var);
 * omitted entirely when unset, so the browser defaults to the current host (local dev).
 */
export function buildRefreshTokenCookieOptions(secure: boolean, domain?: string): CookieOptions {
  return {
    httpOnly: true,
    secure,
    sameSite: 'strict',
    path: REFRESH_TOKEN_COOKIE_PATH,
    ...(domain ? { domain } : {}),
  };
}
