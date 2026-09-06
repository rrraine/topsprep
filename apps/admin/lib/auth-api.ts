import type { AuthSession } from '@topsprep/types';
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
