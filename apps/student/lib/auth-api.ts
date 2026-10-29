import type {
  AuthSession,
  ForgotPasswordRequest,
  PasswordResetResponse,
  ResetPasswordRequest,
} from '@topsprep/types';
import { logoutSession } from '@topsprep/ui/authorized-fetch';
import { API_BASE_URL } from './env';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterDetails {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
}

/**
 * @description Thrown by `login`/`register` on a non-OK response, carrying the HTTP status so the
 * caller (`apps/student/app/page.tsx`) can map it to a user-facing message (401 → invalid
 * credentials, 409 → duplicate email, etc.) without parsing the error string.
 */
export class AuthApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'AuthApiError';
  }
}

async function readApiErrorMessage(response: Response, operation: string): Promise<string> {
  try {
    const body = (await response.json()) as { message?: string | string[] };
    if (Array.isArray(body.message)) return body.message.join(' ');
    if (body.message) return body.message;
  } catch {
    // Keep the status-based fallback when the server does not return JSON.
  }
  return `${operation} failed: ${response.status}`;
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
    throw new AuthApiError(response.status, await readApiErrorMessage(response, 'Login'));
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
    throw new AuthApiError(response.status, await readApiErrorMessage(response, 'Registration'));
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
      await readApiErrorMessage(response, 'Password reset request'),
    );
  }

  return (await response.json()) as PasswordResetResponse;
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
    throw new AuthApiError(response.status, await readApiErrorMessage(response, 'Password reset'));
  }

  return (await response.json()) as PasswordResetResponse;
}
