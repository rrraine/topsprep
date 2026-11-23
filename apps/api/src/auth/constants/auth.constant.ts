import type { CookieOptions } from 'express';

export const BCRYPT_SALT_ROUNDS = 10;

// Shared password-complexity rule — used by RegisterDto.password, ChangePasswordDto.newPassword,
// and ResetPasswordDto.newPassword, so the three DTOs can't quietly drift out of sync with each
// other the way three separate copy-pasted @Matches/@MaxLength decorators could.
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72; // bcrypt silently truncates/ignores input beyond 72 bytes
export const PASSWORD_COMPLEXITY_PATTERN = /(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/;
export const PASSWORD_COMPLEXITY_MESSAGE =
  'must contain an uppercase letter, a lowercase letter, and a number';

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
  | 'access_denied'
  | 'invalid_state'
  | 'missing_email'
  | 'email_not_verified'
  | 'account_conflict'
  | 'server_error';

// Sentinel `info.message` StatelessOAuthStateStore#verify fails with — GoogleAuthCallbackGuard
// checks for this exact string to distinguish a CSRF `state` failure (docs/TO-RESOLVE.md #7)
// from Google's own denied-consent failure, which reaches the guard the same shape (`err: null,
// user: false, info: { message }`) but with a different (Google-controlled, not ours to rely on)
// message. Not user-facing — never rendered as copy anywhere, only compared against.
export const INVALID_OAUTH_STATE_MESSAGE = 'invalid_oauth_state';

// HMAC domain-separation label for StatelessOAuthStateStore's signing key derivation — see that
// file's doc comment for why a label-derived subkey is used instead of a dedicated env var.
export const OAUTH_STATE_HMAC_INFO = 'google-oauth-state';

// How long a signed `state` value remains valid, measured from GoogleAuthGuard's redirect to
// Google's consent screen. Generous enough for a real user to pick an account/enter 2FA on
// Google's side; still short enough to bound replay risk if a state value ever leaked (e.g. via a
// referrer header or proxy log).
export const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

// Redis key prefixes for the JWT revocation lists (docs/ARCHITECTURE.md §5). `:jti:` keys a
// single revoked access token (logout of one session); `:user:` keys a per-user "every token
// issued at or before this instant is dead" cutoff (logout-all / Admin forced invalidation).
export const REVOKED_TOKEN_KEY_PREFIX = 'revoked:jti:';
export const REVOKED_USER_KEY_PREFIX = 'revoked:user:';
// `:sid:` keys a revoked session chain — one sign-in plus every access/refresh pair rotated from
// it (logout kills the whole chain, including the refresh token the server never sees at /logout).
export const REVOKED_SESSION_KEY_PREFIX = 'revoked:sid:';

// Redis key prefixes for the forgot-password flow (PasswordResetService). `:token:` maps a
// SHA-256 hash of the raw reset token (never the raw token itself — see
// PasswordResetService#hash) to the user id it was issued for; `:active:` maps a user id to their
// current token's hash, so requesting a new reset link can find and invalidate an earlier unused
// one (docs/ARCHITECTURE.md §9: reset tokens get "the same handling as refresh tokens" — single
// use, short expiry, invalidated on use/superseded).
export const PASSWORD_RESET_TOKEN_KEY_PREFIX = 'password-reset:token:';
export const PASSWORD_RESET_ACTIVE_KEY_PREFIX = 'password-reset:active:';

// Same shape as the forgot-password key pair above, for the email-verification flow
// (EmailVerificationService) — docs/ARCHITECTURE.md §9 "Require email verification before an
// account is fully active." Requesting a new verification link (resend) invalidates an earlier
// unused one the same way a new reset link does.
export const EMAIL_VERIFICATION_TOKEN_KEY_PREFIX = 'email-verification:token:';
export const EMAIL_VERIFICATION_ACTIVE_KEY_PREFIX = 'email-verification:active:';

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
 * @param lifetime - `AppConfigService#refreshTokenExpiresIn` (e.g. `'7d'`) when setting the cookie,
 * so it survives closing the browser; omit when clearing it.
 */
export function buildRefreshTokenCookieOptions(
  secure: boolean,
  domain?: string,
  lifetime?: string,
): CookieOptions {
  return {
    httpOnly: true,
    secure,
    sameSite: 'strict',
    path: REFRESH_TOKEN_COOKIE_PATH,
    ...(domain ? { domain } : {}),
    // Without a max-age this is a session cookie and the browser drops it on exit, signing the
    // student out. Pass the token lifetime when *setting* the cookie so it persists exactly as
    // long as the token is valid; leave it off when *clearing* (a max-age would defeat the clear).
    ...(lifetime ? { maxAge: parseDurationToSeconds(lifetime) * 1000 } : {}),
  };
}
