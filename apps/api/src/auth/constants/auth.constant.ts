import type { CookieOptions } from 'express';

export const BCRYPT_SALT_ROUNDS = 10;

// Never a real credential — bcrypt.compare is run against this on login when the email
// doesn't exist or the account is Google-only (no password), so response time can't be
// used to enumerate which emails have accounts.
export const DUMMY_BCRYPT_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8Yr6R9mAt2AWx2FL/hj/Bk7lF9EU8O';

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
