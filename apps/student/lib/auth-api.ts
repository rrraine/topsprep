import type {
  AuthSession,
  ForgotPasswordRequest,
  PasswordResetResponse,
  ResetPasswordRequest,
} from '@topsprep/types';
import {
  ApiError as AuthApiError,
  readApiErrorMessage,
  readRetryAfterSeconds,
} from '@topsprep/ui/api-error';
import { logoutSession } from '@topsprep/ui/authorized-fetch';
import { API_BASE_URL } from './env';

// Re-exported under this app's historical name — `apps/student/app/**` imports `AuthApiError`
// from here and does `instanceof AuthApiError` checks; the class itself now lives in
// `@topsprep/ui/api-error` (shared with the Admin app) to kill a second copy of the same class.
export { AuthApiError };

export interface LoginCredentials {
  email: string;
  password: string;
  /** "Remember me" — omitted means remembered (the server's default). */
  rememberMe?: boolean;
}

export interface RegisterDetails {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
}

/**
 * @description Calls the real backend `POST /auth/login`. `credentials: 'include'` so the
 * browser stores the `Set-Cookie` refresh token the response carries. Throws `AuthApiError` on
 * invalid credentials (401) or `Error` on a network failure — the caller decides how to handle
 * that.
 */
export async function login(credentials: LoginCredentials): Promise<AuthSession> {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(credentials),
  });

  if (!response.ok) {
    throw new AuthApiError(
      response.status,
      await readApiErrorMessage(response, (res) => `Login failed: ${res.status}`),
      readRetryAfterSeconds(response),
    );
  }

  return (await response.json()) as AuthSession;
}

/**
 * @description Calls the real backend `POST /auth/logout`, revoking the current session (access
 * token and its paired refresh token) and clearing the httpOnly refresh-token cookie server-side.
 * Recovers from an already-expired access token by refreshing once first (`logoutSession`).
 * Callers should still clear local state (`clearAccessToken`/`clearSessionCookie`) even if this
 * throws — a network failure shouldn't leave the user stuck looking logged in.
 */
export async function logout(): Promise<void> {
  await logoutSession(API_BASE_URL);
}

/**
 * @description Calls `POST /auth/logout?scope=all` — revokes every one of the student's sessions,
 * not just this device's (Account's "Sign out of all devices", SCREEN_SPECS.md §S14). Same
 * recovery/cleanup contract as `logout()`: callers should still clear local state even if this
 * throws.
 */
export async function logoutAllDevices(): Promise<void> {
  await logoutSession(API_BASE_URL, 'all');
}

/**
 * @description Calls the real backend `POST /auth/google/exchange`, trading the one-time code
 * `/auth/callback` received on `?code=` for the real `AuthSession`. `googleAuth()` (the "Continue
 * with Google" button) never calls this directly — it's a full top-level navigation to
 * `${API_BASE_URL}/auth/google`, not a fetch — this only runs from `apps/student/app/auth/callback`
 * after Google's redirect lands back on the frontend. Throws `AuthApiError` if the code is
 * invalid, expired, or already used (401).
 */
export async function exchangeGoogleCode(code: string): Promise<AuthSession> {
  const response = await fetch(`${API_BASE_URL}/auth/google/exchange`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ code }),
  });

  if (!response.ok) {
    throw new AuthApiError(response.status, `Google sign-in failed: ${response.status}`);
  }

  return (await response.json()) as AuthSession;
}

const GOOGLE_SIGN_IN_URL = `${API_BASE_URL}/auth/google`;

/**
 * @description Starts the Google OAuth flow via a full top-level browser navigation (not a
 * fetch) to `GET /auth/google`, which redirects to Google's consent screen. Google eventually
 * redirects back to the backend's `/auth/google/callback`, which redirects again to this app's
 * `/auth/callback?code=...` (success) or `/?googleError=...` (failure) — see `AuthApiError`'s
 * sibling `exchangeGoogleCode` and `apps/student/app/auth/callback/page.tsx`.
 */
export function startGoogleSignIn(): void {
  // Must be a real top-level navigation, not client-side routing — GOOGLE_SIGN_IN_URL points at
  // the backend (a different origin in every env), which then 302s the browser on to Google.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- external origin
  window.location.href = GOOGLE_SIGN_IN_URL;
}

/**
 * @description Calls the real backend `POST /auth/register`. Always creates a Student account —
 * `RegisterDto` has no `role` field, so there's nothing client-supplied to trust either way.
 * Throws `AuthApiError` on a duplicate email (409) or a password that fails the backend's
 * complexity rule (400), or `Error` on a network failure.
 */
export async function register(details: RegisterDetails): Promise<AuthSession> {
  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(details),
  });

  if (!response.ok) {
    throw new AuthApiError(
      response.status,
      await readApiErrorMessage(response, (res) => `Registration failed: ${res.status}`),
    );
  }

  return (await response.json()) as AuthSession;
}

/**
 * @description Calls the real backend `POST /auth/forgot-password`. Resolves with the backend's
 * generic message whether or not the email has an account (anti-enumeration) — the caller must
 * show the same "sent" state either way. Throws `AuthApiError` on an invalid email (400) or the
 * rate limit (429), or `Error` on a network failure.
 */
export async function requestPasswordReset(
  payload: ForgotPasswordRequest,
): Promise<PasswordResetResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new AuthApiError(
      response.status,
      await readApiErrorMessage(response, (res) => `Password reset request failed: ${res.status}`),
    );
  }

  return (await response.json()) as PasswordResetResponse;
}

/**
 * @description Calls the public `POST /auth/request-verification-email`: asks for a fresh
 * verification link for an account that can't log in yet. The backend answers identically whether
 * or not the email is registered, so this never tells the caller anything about an account.
 * Throws `AuthApiError` (429 when rate limited) or `Error` on a network failure.
 * @param email - The address typed on the login form.
 */
export async function requestVerificationEmail(email: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/auth/request-verification-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (!response.ok) {
    throw new AuthApiError(
      response.status,
      await readApiErrorMessage(
        response,
        (res) => `Verification email request failed: ${res.status}`,
      ),
    );
  }
}

/**
 * @description Calls the real backend `GET /auth/verify-email`, which consumes the single-use
 * token from the emailed link and marks the account verified. Throws `AuthApiError` on a
 * bad/used/expired token (400) or the rate limit (429), or `Error` on a network failure.
 */
export async function verifyEmail(token: string): Promise<void> {
  const response = await fetch(
    `${API_BASE_URL}/auth/verify-email?token=${encodeURIComponent(token)}`,
  );

  if (!response.ok) {
    throw new AuthApiError(
      response.status,
      await readApiErrorMessage(response, (res) => `Email verification failed: ${res.status}`),
    );
  }
}

/**
 * @description Calls the real backend `POST /auth/reset-password`, which sets the new password
 * and signs the account out everywhere. Never returns a session — the user logs in afterwards.
 * Throws `AuthApiError` on a bad/used/expired token or weak password (both 400 — told apart by
 * `classifyResetPasswordFailure`) or the rate limit (429), or `Error` on a network failure. The
 * thrown error never includes the token.
 */
export async function resetPassword(payload: ResetPasswordRequest): Promise<PasswordResetResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new AuthApiError(
      response.status,
      await readApiErrorMessage(response, (res) => `Password reset failed: ${res.status}`),
    );
  }

  return (await response.json()) as PasswordResetResponse;
}
