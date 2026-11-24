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
export const AUTH_IDENTITY_COOKIE_NAME = 'topsprep_identity';
// Marker: present only while the session is "remembered" (Remember me). Lets
// `renewSessionCookie` extend a remembered session without turning a session-only one persistent.
export const AUTH_REMEMBER_COOKIE_NAME = 'topsprep_remember';

/** `reviewer` is the Admin reviewer: signs in to the Admin app with fewer pages than `admin`. */
export type SessionRole = 'student' | 'admin' | 'reviewer';

const SESSION_ROLES: readonly SessionRole[] = ['student', 'admin', 'reviewer'];

/**
 * @description Maps the API's `User.role` (`STUDENT`, `ADMIN`, `ADMIN_REVIEWER`) to the session
 * role. Anything unrecognised becomes `student`, the role with the least access to the Admin app.
 * @param apiRole - `user.role` from a login, registration or OAuth response.
 */
export function toSessionRole(apiRole: string): SessionRole {
  if (apiRole === 'ADMIN') return 'admin';
  if (apiRole === 'ADMIN_REVIEWER') return 'reviewer';
  return 'student';
}

/** True for the roles that use the Admin app (`admin`, `reviewer`). */
export function isStaffRole(role: SessionRole | null | undefined): role is 'admin' | 'reviewer' {
  return role === 'admin' || role === 'reviewer';
}

/**
 * @description Narrows a raw cookie value to a `SessionRole`, or `null` when it's missing or not
 * one of the known roles. Safe on the server (pass `cookies().get(...)?.value`) and in `proxy.ts`.
 * @param value - The `topsprep_session` cookie's value.
 */
export function parseSessionRole(value: string | null | undefined): SessionRole | null {
  return SESSION_ROLES.includes(value as SessionRole) ? (value as SessionRole) : null;
}

/** @description Reads the session role from `document.cookie`. Browser-only; `null` on the server. */
export function getSessionRole(): SessionRole | null {
  if (typeof document === 'undefined') return null;
  const cookie = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith(`${AUTH_COOKIE_NAME}=`));
  return parseSessionRole(cookie?.slice(AUTH_COOKIE_NAME.length + 1));
}

export interface SessionIdentity {
  email: string;
  firstName: string | null;
  lastName: string | null;
}

// Matches the backend's default refresh-token lifetime (REFRESH_TOKEN_EXPIRES_IN=7d), so the
// route-guard cookie doesn't expire before the real session does. It's only a routing hint — if the
// refresh token is already gone, the first guarded request fails and sends the user to sign-in.
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

/**
 * @description Sets the demo session cookie. Browser-only — call from a Client Component after
 * a successful sign-in/sign-up submit, never from middleware or a Server Component.
 * @param role - The role to persist for subsequent route-guard checks.
 * @param identity - Name/email shown in the profile menu.
 * @param options - `remember: false` ("Remember me" unchecked) writes session cookies that the
 * browser drops on exit; otherwise they last `SESSION_MAX_AGE_SECONDS`. Defaults to remembered.
 */
export function setSessionCookie(
  role: SessionRole,
  identity?: SessionIdentity,
  options: { remember?: boolean } = {},
): void {
  if (typeof document === 'undefined') return;
  const remember = options.remember ?? true;
  const lifetime = remember ? `; max-age=${SESSION_MAX_AGE_SECONDS}` : '';
  document.cookie = `${AUTH_COOKIE_NAME}=${role}; path=/${lifetime}; samesite=lax`;
  if (identity) {
    document.cookie = `${AUTH_IDENTITY_COOKIE_NAME}=${encodeURIComponent(JSON.stringify(identity))}; path=/${lifetime}; samesite=lax`;
  }
  document.cookie = remember
    ? `${AUTH_REMEMBER_COOKIE_NAME}=1; path=/; max-age=${SESSION_MAX_AGE_SECONDS}; samesite=lax`
    : `${AUTH_REMEMBER_COOKIE_NAME}=; path=/; max-age=0`;
}

/**
 * @description Re-stamps the existing session cookies with a fresh lifetime, so a student who
 * keeps using the app isn't bounced to sign-in when the original 7 days run out while their
 * refresh token (which also slides forward on every refresh) is still good. No-op if there is no
 * session cookie. Browser-only.
 */
export function renewSessionCookie(): void {
  if (typeof document === 'undefined') return;
  // A session-only login (no marker) must stay session-only — never extend it.
  const isRemembered = document.cookie
    .split('; ')
    .some((part) => part === `${AUTH_REMEMBER_COOKIE_NAME}=1`);
  if (!isRemembered) return;
  for (const name of [AUTH_COOKIE_NAME, AUTH_IDENTITY_COOKIE_NAME, AUTH_REMEMBER_COOKIE_NAME]) {
    const entry = document.cookie.split('; ').find((part) => part.startsWith(`${name}=`));
    if (!entry) continue;
    document.cookie = `${entry}; path=/; max-age=${SESSION_MAX_AGE_SECONDS}; samesite=lax`;
  }
}

/**
 * @description Reads the identity captured by the current frontend session. Invalid or missing
 * cookie data is treated as an empty identity so the profile can still render its zero state.
 */
export function getSessionIdentity(): SessionIdentity | null {
  if (typeof document === 'undefined') return null;

  const cookie = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith(`${AUTH_IDENTITY_COOKIE_NAME}=`));
  if (!cookie) return null;

  try {
    const value: unknown = JSON.parse(
      decodeURIComponent(cookie.slice(AUTH_IDENTITY_COOKIE_NAME.length + 1)),
    );
    if (!value || typeof value !== 'object') return null;
    const identity = value as Partial<SessionIdentity>;
    if (typeof identity.email !== 'string') return null;
    return {
      email: identity.email,
      firstName: typeof identity.firstName === 'string' ? identity.firstName : null,
      lastName: typeof identity.lastName === 'string' ? identity.lastName : null,
    };
  } catch {
    return null;
  }
}

/**
 * @description Derives an `AppSidebar` user footer's name + initials from split first/last name
 * fields, falling back to `fallbackName`/"—" when neither is present. Shared by every host page's
 * sidebar so a fabricated identity (e.g. a hardcoded "John Dela Cruz") can't silently stand in for
 * `getSessionIdentity()` on any one page.
 * @param identity - Real identity fields (`getSessionIdentity()`, or richer overview data), or `null`.
 * @param fallbackName - Shown when neither `firstName` nor `lastName` is available.
 */
export function deriveSidebarIdentity(
  identity: { firstName: string | null; lastName: string | null } | null,
  fallbackName: string,
): { name: string; initials: string } {
  const firstName = identity?.firstName ?? null;
  const lastName = identity?.lastName ?? null;
  const fullName = firstName || lastName ? [firstName, lastName].filter(Boolean).join(' ') : null;
  const initials = [firstName?.[0], lastName?.[0]].filter(Boolean).join('') || '—';
  return { name: fullName ?? fallbackName, initials };
}

/**
 * @description Clears the demo session cookie, e.g. on sign-out. Browser-only.
 */
export function clearSessionCookie(): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${AUTH_COOKIE_NAME}=; path=/; max-age=0`;
  document.cookie = `${AUTH_IDENTITY_COOKIE_NAME}=; path=/; max-age=0`;
  document.cookie = `${AUTH_REMEMBER_COOKIE_NAME}=; path=/; max-age=0`;
}
