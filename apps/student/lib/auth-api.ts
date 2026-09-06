import type { AuthSession } from '@topsprep/types';
import { API_BASE_URL } from './env';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterDetails {
  email: string;
  password: string;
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
    throw new AuthApiError(response.status, `Registration failed: ${response.status}`);
  }

  return (await response.json()) as AuthSession;
}
