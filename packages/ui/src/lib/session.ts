/**
 * FE-only demo session handling for role-based route guarding.
 *
 * There's no real backend auth yet (see SRS Module 1 — JWT-based sessions via Passport are a
 * separate, not-yet-built piece). Until then: a hardcoded admin/admin123 credential check decides
 * the role, stored in a plain (unsigned, unencrypted) cookie that each app's `middleware.ts`
 * reads to guard routes and redirect between the Student and Admin apps.
 *
 * This is intentionally NOT secure — anyone can set this cookie by hand in devtools and get
 * "admin" access to route guarding (though not to any real data, since there's no backend to
 * authorize against yet either). Replace with real JWT verification once the API exists.
 *
 * Kept dependency-free (no React, no Next imports) so it's safe to import from both client
 * components and each app's `proxy.ts` (Next.js 16's route-guard convention, formerly
 * `middleware.ts`).
 */

export const AUTH_COOKIE_NAME = 'topsprep_session';
export const AUTH_IDENTITY_COOKIE_NAME = 'topsprep_identity';

export type SessionRole = 'student' | 'admin';

export interface SessionIdentity {
  email: string;
  firstName: string | null;
  lastName: string | null;
}

export const DEMO_ADMIN_CREDENTIALS = {
  email: 'admin@gmail.com',
  password: 'admin123',
} as const;

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8; // 8 hours

/**
 * @description Decides the session role from sign-in credentials. Matches the hardcoded demo
 * admin credentials (case-insensitive on the email/username field) → "admin"; anything else →
 * "student". There's no real credential verification yet, so every non-admin submission
 * succeeds as a student sign-in.
 * @param email - The email/username field value from the sign-in form.
 * @param password - The password field value from the sign-in form.
 */
export function resolveRoleFromCredentials(email: string, password: string): SessionRole {
  const isDemoAdmin =
    email.trim().toLowerCase() === DEMO_ADMIN_CREDENTIALS.email &&
    password === DEMO_ADMIN_CREDENTIALS.password;
  return isDemoAdmin ? 'admin' : 'student';
}

/**
 * @description Sets the demo session cookie. Browser-only — call from a Client Component after
 * a successful sign-in/sign-up submit, never from middleware or a Server Component.
 * @param role - The role to persist for subsequent route-guard checks.
 */
export function setSessionCookie(role: SessionRole, identity?: SessionIdentity): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${AUTH_COOKIE_NAME}=${role}; path=/; max-age=${SESSION_MAX_AGE_SECONDS}; samesite=lax`;
  if (identity) {
    document.cookie = `${AUTH_IDENTITY_COOKIE_NAME}=${encodeURIComponent(JSON.stringify(identity))}; path=/; max-age=${SESSION_MAX_AGE_SECONDS}; samesite=lax`;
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
 * @description Clears the demo session cookie, e.g. on sign-out. Browser-only.
 */
export function clearSessionCookie(): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${AUTH_COOKIE_NAME}=; path=/; max-age=0`;
  document.cookie = `${AUTH_IDENTITY_COOKIE_NAME}=; path=/; max-age=0`;
}
