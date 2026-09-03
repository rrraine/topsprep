/**
 * FE-only route-guard session cookie.
 *
 * Real auth is `POST /auth/login`/`POST /auth/register` (see each app's `lib/auth-api.ts`), which
 * returns the caller's real role and a JWT access token (stored separately — see
 * `@topsprep/ui/auth-token`). This cookie is a *derived*, plain (unsigned, unencrypted) record of
 * that real role, set right after a successful login/registration, purely so each app's
 * Edge-runtime `proxy.ts` (which can only read cookies, not `sessionStorage`) can route-guard
 * pages and redirect a signed-in user between the Student and Admin apps. It is not itself a
 * credential — no route trusts it for anything but which app to redirect to; every actual data
 * request is authorized by the real access token via `Authorization: Bearer`, verified
 * server-side by `JwtAuthGuard`/`RolesGuard`.
 *
 * Kept dependency-free (no React, no Next imports) so it's safe to import from both client
 * components and each app's `proxy.ts` (Next.js 16's route-guard convention, formerly
 * `middleware.ts`).
 */

export const AUTH_COOKIE_NAME = 'topsprep_session';

export type SessionRole = 'student' | 'admin';

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8; // 8 hours

/**
 * @description Sets the demo session cookie. Browser-only — call from a Client Component after
 * a successful sign-in/sign-up submit, never from middleware or a Server Component.
 * @param role - The role to persist for subsequent route-guard checks.
 */
export function setSessionCookie(role: SessionRole): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${AUTH_COOKIE_NAME}=${role}; path=/; max-age=${SESSION_MAX_AGE_SECONDS}; samesite=lax`;
}

/**
 * @description Clears the demo session cookie, e.g. on sign-out. Browser-only.
 */
export function clearSessionCookie(): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${AUTH_COOKIE_NAME}=; path=/; max-age=0`;
}
