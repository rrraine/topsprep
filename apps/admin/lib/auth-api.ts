import type { AuthSession } from '@topsprep/types';
import { API_BASE_URL } from './env';

export interface LoginCredentials {
  email: string;
  password: string;
}

/**
 * @description Calls the real backend `POST /auth/login`. `credentials: 'include'` so the
 * browser stores the `Set-Cookie` refresh token the response carries. Throws on invalid
 * credentials (401) or a network failure — the caller (`apps/admin/app/page.tsx`) decides how to
 * handle that; there's no error-display wiring yet (see `docs/API-ENDPOINTS.md`).
 */
export async function login(credentials: LoginCredentials): Promise<AuthSession> {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(credentials),
  });

  if (!response.ok) {
    throw new Error(`Login failed: ${response.status}`);
  }

  return (await response.json()) as AuthSession;
}
