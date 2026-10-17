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

/**
 * @description Thrown by `login` on a non-OK response, carrying the HTTP status so the caller
 * (`apps/admin/app/page.tsx`) can map it to a user-facing message (401 → invalid credentials)
 * without parsing the error string.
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
    throw new AuthApiError(response.status, `Login failed: ${response.status}`);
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
