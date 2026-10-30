import type { ReportProblemPayload, StudentNotificationPreferences } from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch, refreshAccessToken, signOutLocally } from '@topsprep/ui/authorized-fetch';
import {
  DELETE_ACCOUNT_ENDPOINT,
  REPORT_PROBLEM_ENDPOINT,
} from '../app/constants/account.constant';
import { NOTIFICATION_PREFERENCES_ENDPOINT } from '../app/constants/notifications.constant';
import { API_BASE_URL } from './env';

async function errorMessage(response: Response, fallback: string): Promise<string> {
  const body = (await response.json().catch(() => null)) as { message?: unknown } | null;
  if (typeof body?.message === 'string') return body.message;
  if (Array.isArray(body?.message)) return body.message.join(' ');
  return fallback;
}

/** @description Account Settings' Notifications tab — defaults until the student saves. */
export async function fetchNotificationPreferences(
  signal?: AbortSignal,
): Promise<StudentNotificationPreferences> {
  const response = await authorizedFetch(`${API_BASE_URL}${NOTIFICATION_PREFERENCES_ENDPOINT}`, {
    credentials: 'include',
    headers: { ...authHeader() },
    signal,
  });
  if (!response.ok) {
    throw new Error(await errorMessage(response, `Request failed: ${response.status}`));
  }
  return (await response.json()) as StudentNotificationPreferences;
}

export async function updateNotificationPreferences(
  preferences: StudentNotificationPreferences,
): Promise<StudentNotificationPreferences> {
  const response = await authorizedFetch(`${API_BASE_URL}${NOTIFICATION_PREFERENCES_ENDPOINT}`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify(preferences),
  });
  if (!response.ok) {
    throw new Error(await errorMessage(response, "Couldn't save your preferences"));
  }
  return (await response.json()) as StudentNotificationPreferences;
}

/** @description Account Settings' "Report a problem" — store-only, no response body. */
export async function submitProblemReport(payload: ReportProblemPayload): Promise<void> {
  const response = await authorizedFetch(`${API_BASE_URL}${REPORT_PROBLEM_ENDPOINT}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await errorMessage(response, "Couldn't submit your report"));
  }
}

/**
 * @description Soft-deletes the signed-in student's account (`DELETE /auth/account`) — scrubs
 * identity and revokes every session server-side. Deliberately plain `fetch`, not
 * `authorizedFetch`: an incorrect password is a 400, and that must stay on the dialog as a form
 * error, not be treated as an expired session (same reasoning as `@topsprep/ui/password-change`).
 * On a 401 it refreshes the access token and retries once; only if that also fails does it clear
 * local auth state. `currentPassword` is blank for a Google-only account — the backend skips the
 * check then.
 */
export async function deleteAccount(currentPassword: string): Promise<void> {
  const send = (): Promise<Response> =>
    fetch(`${API_BASE_URL}${DELETE_ACCOUNT_ENDPOINT}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...authHeader() },
      body: JSON.stringify(currentPassword ? { currentPassword } : {}),
    });

  let response: Response;
  try {
    response = await send();
    if (response.status === 401 && (await refreshAccessToken(`${API_BASE_URL}/auth/refresh`))) {
      response = await send();
    }
  } catch {
    throw new Error("Couldn't delete your account — please try again.");
  }

  if (!response.ok) {
    if (response.status === 401) signOutLocally();
    throw new Error(await errorMessage(response, "Couldn't delete your account"));
  }

  signOutLocally();
}
