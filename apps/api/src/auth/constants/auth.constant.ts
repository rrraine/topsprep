import type { CookieOptions } from 'express';

export const BCRYPT_SALT_ROUNDS = 10;

// Never a real credential — bcrypt.compare is run against this on login when the email
// doesn't exist or the account is Google-only (no password), so response time can't be
// used to enumerate which emails have accounts.
export const DUMMY_BCRYPT_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8Yr6R9mAt2AWx2FL/hj/Bk7lF9EU8O';

export const REFRESH_TOKEN_COOKIE_NAME = 'refreshToken';

// Redis key prefix + TTL for the Google OAuth callback's exchange-code handoff
// (GoogleOAuthExchangeService). The code is single-use (Redis GETDEL) and lives just long enough
// for the browser to finish the redirect to the frontend and immediately call back to exchange
// it — never long enough to be a meaningfully replayable credential if leaked (e.g. via a
// referrer header or browser history).
export const GOOGLE_OAUTH_EXCHANGE_CODE_PREFIX = 'google-oauth-exchange:';
export const GOOGLE_OAUTH_EXCHANGE_CODE_TTL_SECONDS = 60;

// Machine-readable codes the frontend maps to copy on the sign-in screen
// (`?googleError=<code>` on the redirect back to `FRONTEND_URL`) — see
// GoogleOAuthRedirectFilter/GoogleAuthCallbackGuard, the only two places these are thrown.
export type GoogleOAuthErrorCode =
  'access_denied' | 'missing_email' | 'email_not_verified' | 'account_conflict' | 'server_error';

// Redis key prefixes for the JWT revocation lists (docs/ARCHITECTURE.md §5). `:jti:` keys a
// single revoked access token (logout of one session); `:user:` keys a per-user "every token
// issued at or before this instant is dead" cutoff (logout-all / Admin forced invalidation).
export const REVOKED_TOKEN_KEY_PREFIX = 'revoked:jti:';
export const REVOKED_USER_KEY_PREFIX = 'revoked:user:';

/**
 * @description Converts a `jsonwebtoken`-style duration string (`'1h'`, `'30m'`, `'7d'`, `'45s'`,
 * or a bare number of seconds) to whole seconds. Used to bound how long a revocation entry needs
 * to live — never longer than the token it shadows could itself remain valid.
 * @param duration - The duration string, e.g. `AppConfigService#jwtExpiresIn`.
 */
export function parseDurationToSeconds(duration: string): number {
  const match = /^(\d+)\s*(s|m|h|d)?$/.exec(duration.trim());
  if (!match) {
    throw new Error(
      `Unsupported JWT duration format: "${duration}" (expected e.g. "1h", "7d", "3600")`,
    );
  }
  const value = Number(match[1]);
  const unit = match[2] ?? 's';
  const secondsPerUnit = { s: 1, m: 60, h: 3_600, d: 86_400 }[unit] ?? 1;
  return value * secondsPerUnit;
}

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
