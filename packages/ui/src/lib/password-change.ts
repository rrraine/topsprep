import type { AuthSession } from '@topsprep/types';
import { authHeader, setAccessToken } from './auth-token';
import { refreshAccessToken, signOutLocally } from './authorized-fetch';

/** Why a `POST /auth/change-password` call failed — each maps to its own on-form message. */
export type PasswordChangeFailureKind =
  | 'incorrect-current-password'
  | 'no-password-set'
  | 'password-already-set'
  | 'weak-new-password'
  | 'rate-limited'
  | 'session-expired'
  | 'unknown';

/** On-form copy for each failure kind — shared so the Student and Admin apps never drift apart. */
export const PASSWORD_CHANGE_FAILURE_MESSAGES: Record<PasswordChangeFailureKind, string> = {
  'incorrect-current-password': 'Your current password is incorrect.',
  'no-password-set': "This account signs in with Google and doesn't have a password to change.",
  'password-already-set': 'This account already has a password. Reload the page to change it.',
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
    if (message.includes('already has a password')) return 'password-already-set';
    if (message.includes('google') || message.includes('no password')) return 'no-password-set';
    if (message.includes('newpassword')) return 'weak-new-password';
  }
  return 'unknown';
}

/**
 * @description Changes the signed-in user's password via `POST /auth/change-password` (shared by
 * the Student and Admin apps) and stores the new access token the backend returns — it revokes
 * every older token, so keeping the old one would sign the user out on their next request.
 * Deliberately plain `fetch`, not `authorizedFetch`: a form error must stay on the form. On a 401
 * it refreshes the access token and retries once (like `authorizedFetch`); only if that fails too
 * does it clear local auth state and return to sign-in. Throws `PasswordChangeError` on any
 * failure.
 * @param apiBaseUrl - The app's `API_BASE_URL`.
 * @param payload - Current and new password.
 */
export async function changePassword(
  apiBaseUrl: string,
  payload: { currentPassword: string; newPassword: string },
): Promise<AuthSession> {
  return postPasswordRoute(apiBaseUrl, '/auth/change-password', payload);
}

/**
 * @description Adds a first password to a Google-only account via `POST /auth/set-password`.
 * Same handling as `changePassword` (token refresh-and-retry, new access token stored, form errors
 * stay on the form).
 * @param apiBaseUrl - The app's `API_BASE_URL`.
 * @param payload - The new password.
 */
export async function setPassword(
  apiBaseUrl: string,
  payload: { newPassword: string },
): Promise<AuthSession> {
  return postPasswordRoute(apiBaseUrl, '/auth/set-password', payload);
}

async function postPasswordRoute(
  apiBaseUrl: string,
  path: string,
  payload: object,
): Promise<AuthSession> {
  const send = (): Promise<Response> =>
    fetch(`${apiBaseUrl}${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...authHeader() },
      body: JSON.stringify(payload),
    });

  let response: Response;
  try {
    response = await send();
    // An expired access token isn't the end of the session — refresh it and try once more, the
    // same recovery `authorizedFetch` performs. (A wrong current password is a 400, never a 401.)
    if (response.status === 401 && (await refreshAccessToken(`${apiBaseUrl}/auth/refresh`))) {
      response = await send();
    }
  } catch {
    throw new PasswordChangeError('unknown');
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: unknown } | null;
    const message = (
      Array.isArray(body?.message) ? body.message.join(' ') : String(body?.message ?? '')
    ).toLowerCase();
    const kind = classifyPasswordChangeFailure(response.status, message);

    // Still 401 after a refresh attempt: the session is truly over.
    if (kind === 'session-expired') signOutLocally();
    throw new PasswordChangeError(kind);
  }

  const session = (await response.json()) as AuthSession;
  setAccessToken(session.accessToken);
  return session;
}
