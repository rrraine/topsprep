/** The sign-in screen. */
export const SIGN_IN_PATH = '/';
export const FORGOT_PASSWORD_PATH = '/forgot-password';
/** Where the emailed reset link lands (`/reset-password?token=...`). */
export const RESET_PASSWORD_PATH = '/reset-password';

/**
 * Pages anyone can open whether or not they have a session cookie, and that the route guard never
 * redirects away from — a stale or other-role cookie must not break a password-reset link.
 */
export const OPEN_AUTH_PATHS = [FORGOT_PASSWORD_PATH, RESET_PASSWORD_PATH];
