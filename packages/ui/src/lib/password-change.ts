import type { AuthSession } from '@topsprep/types';
import { authHeader, clearAccessToken, setAccessToken } from './auth-token';
import { clearSessionCookie } from './session';

/** Why a `POST /auth/change-password` call failed — each maps to its own on-form message. */
export type PasswordChangeFailureKind =
  | 'incorrect-current-password'
  | 'no-password-set'
  | 'weak-new-password'
  | 'rate-limited'
  | 'session-expired'
  | 'unknown';

/** On-form copy for each failure kind — shared so the Student and Admin apps never drift apart. */
export const PASSWORD_CHANGE_FAILURE_MESSAGES: Record<PasswordChangeFailureKind, string> = {
  'incorrect-current-password': 'Your current password is incorrect.',
  'no-password-set': "This account signs in with Google and doesn't have a password to change.",
  'weak-new-password':
    'Your new password must be at least 8 characters and include an uppercase letter, a lowercase letter, and a number.',
  'rate-limited': 'Too many password change attempts. Please wait a few minutes and try again.',
  'session-expired': 'Your session has expired. Please sign in again.',
  unknown: "Couldn't change your password. Please try again.",
};

/** Thrown by `changePassword` — `message` is user-facing copy, `kind` is for branching. */
export class PasswordChangeError extends Error {
  constructor(readonly kind: PasswordChangeFailureKind) {
    super(PASSWORD_CHANGE_FAILURE_MESSAGES[kind]);
    this.name = 'PasswordChangeError';
  }
}

/**
 * @description Classifies a failed change-password response. 401 only ever means the session
 * expired (a wrong current password is a 400 — see `AuthService.changePassword`); the three
 * 400 cases are told apart by the backend's message, the same way the sign-up form matches
 * validation messages.
 * @param status - The HTTP status.
 * @param message - The response body's `message`, flattened to one lowercase string.
 */
export function classifyPasswordChangeFailure(
  status: number,
  message: string,
): PasswordChangeFailureKind {
  if (status === 401) return 'session-expired';
  if (status === 429) return 'rate-limited';
  if (status === 400) {
    // "Current password is incorrect", or class-validator's "currentPassword should not be empty".
    if (message.includes('current password') || message.includes('currentpassword')) {
      return 'incorrect-current-password';
    }
    if (message.includes('google') || message.includes('no password')) return 'no-password-set';
    if (message.includes('newpassword')) return 'weak-new-password';
  }
  return 'unknown';
}

/**
 * @description Changes the signed-in user's password via `POST /auth/change-password` (shared by
 * the Student and Admin apps) and stores the new access token the backend returns — it revokes
 * every older token, so keeping the old one would sign the user out on their next request.
 * Deliberately plain `fetch`, not `authorizedFetch`: a form error must stay on the form. Only a
 * genuinely expired session (401) clears local auth state and returns to the sign-in screen, the
 * same recovery `authorizedFetch` performs. Throws `PasswordChangeError` on any failure.
 * @param apiBaseUrl - The app's `API_BASE_URL`.
 * @param payload - Current and new password.
 */
export async function changePassword(
  apiBaseUrl: string,
  payload: { currentPassword: string; newPassword: string },
): Promise<AuthSession> {
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/auth/change-password`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...authHeader() },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new PasswordChangeError('unknown');
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: unknown } | null;
    const message = (
      Array.isArray(body?.message) ? body.message.join(' ') : String(body?.message ?? '')
    ).toLowerCase();
    const kind = classifyPasswordChangeFailure(response.status, message);

    if (kind === 'session-expired' && typeof window !== 'undefined') {
      clearAccessToken();
      clearSessionCookie();
      window.location.href = '/';
    }
    throw new PasswordChangeError(kind);
  }

  const session = (await response.json()) as AuthSession;
  setAccessToken(session.accessToken);
  return session;
}
