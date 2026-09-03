/**
 * Client-side storage for the JWT access token issued by `POST /auth/login` /
 * `POST /auth/register` (`AuthSession.accessToken`). `sessionStorage`, not `localStorage` — this
 * is a short-lived token (`JWT_EXPIRES_IN`, default 1h) meant to live only for the current tab
 * session; the longer-lived refresh token already lives in an httpOnly cookie set directly by the
 * backend (docs/ARCHITECTURE.md §9) and is never touched here.
 *
 * Kept dependency-free (no React, no Next imports), same convention as `session.ts`.
 */

const ACCESS_TOKEN_STORAGE_KEY = 'topsprep_access_token';

/** @description Persists the access token after a successful sign-in/sign-up. Browser-only. */
export function setAccessToken(token: string): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, token);
}

/** @description Reads the stored access token, or `null` if none is stored (not signed in yet,
 * or the tab session ended). Browser-only. */
export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
}

/** @description Clears the stored access token, e.g. on sign-out or a 401 response. Browser-only. */
export function clearAccessToken(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
}

/**
 * @description Builds the `Authorization` header for an authenticated `fetch` call — spread it
 * into `headers`. Returns `{}` when no token is stored yet, so the request goes out
 * header-less and the backend's `JwtAuthGuard` rejects it with its normal 401, rather than this
 * throwing before the request is even made.
 */
export function authHeader(): Record<string, string> {
  const token = getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
