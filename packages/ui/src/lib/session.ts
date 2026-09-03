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

export type SessionRole = 'student' | 'admin';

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
