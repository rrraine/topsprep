/** The sign-in screen. */
export const SIGN_IN_PATH = '/';
export const FORGOT_PASSWORD_PATH = '/forgot-password';
/** Where the emailed reset link lands (`/reset-password?token=...`). */
export const RESET_PASSWORD_PATH = '/reset-password';
/** Where the emailed verification link lands (`/verify-email?token=...`). */
export const VERIFY_EMAIL_PATH = '/verify-email';
/** Where the API sends the browser after Google sign-in (`/auth/callback?code=...`). The student has
 * no session cookie yet at this point, so the route guard must let it through. */
export const GOOGLE_CALLBACK_PATH = '/auth/callback';

/**
 * Pages anyone can open whether or not they have a session cookie, and that the route guard never
 * redirects away from — a stale or other-role cookie must not break a password-reset link.
 */
export const OPEN_AUTH_PATHS = [
  FORGOT_PASSWORD_PATH,
  RESET_PASSWORD_PATH,
  VERIFY_EMAIL_PATH,
  GOOGLE_CALLBACK_PATH,
];

/** Public release history, built from CHANGELOG.md. */
export const CHANGELOG_PATH = '/changelog';

/** Public Privacy Policy — linked from Google's OAuth consent screen, so it must stay public. */
export const PRIVACY_PATH = '/privacy';

/** Public pages anyone can read, signed in (either role) or not. */
export const PUBLIC_PAGE_PATHS = [CHANGELOG_PATH, PRIVACY_PATH];
