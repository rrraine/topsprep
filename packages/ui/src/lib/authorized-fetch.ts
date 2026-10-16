import { clearAccessToken, setAccessToken } from './auth-token';
import { clearSessionCookie } from './session';

// Both apps' API_BASE_URL ends in this prefix (apps/api/src/main.ts's global prefix), so the
// refresh endpoint can be derived from any guarded request's own URL — no per-app configuration.
const API_PREFIX = '/api/v1';

// One refresh at a time per tab. The backend rotates the refresh token on every call (the old one
// is revoked), so two parallel refreshes would race: the second would present an already-revoked
// token and fail. Concurrent 401s all wait on this one promise instead.
let refreshInFlight: Promise<string | null> | null = null;

/**
 * @description Works out `POST {base}/auth/refresh` from a guarded request's URL by cutting it at
 * the `/api/v1` prefix. `null` if the URL doesn't contain the prefix (nothing to refresh against).
 * @param input - The original request's URL.
 */
function refreshUrlFor(input: RequestInfo | URL): string | null {
  const raw = input instanceof Request ? input.url : String(input);
  const prefixAt = raw.indexOf(`${API_PREFIX}/`);
  return prefixAt === -1 ? null : `${raw.slice(0, prefixAt)}${API_PREFIX}/auth/refresh`;
}

/**
 * @description Trades the httpOnly refresh-token cookie for a new access token via
 * `POST /auth/refresh` and stores it. Deduplicated: callers that arrive while a refresh is already
 * running share its result. Resolves to the new access token, or `null` if the refresh failed
 * (cookie missing/expired/revoked, throttled, or network error) — the session is then truly over.
 * @param refreshUrl - The `/auth/refresh` URL for this API.
 */
export function refreshAccessToken(refreshUrl: string): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = (async (): Promise<string | null> => {
      try {
        const response = await fetch(refreshUrl, { method: 'POST', credentials: 'include' });
        if (!response.ok) return null;
        const body = (await response.json()) as { accessToken?: unknown };
        if (typeof body.accessToken !== 'string') return null;
        setAccessToken(body.accessToken);
        return body.accessToken;
      } catch {
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

/**
 * @description Ends the local session — clears the access token and the route-guard session
 * cookie — and returns to `/` (the sign-in screen in both apps). Browser-only.
 */
export function signOutLocally(): void {
  if (typeof window === 'undefined') return;
  clearAccessToken();
  clearSessionCookie();
  window.location.href = '/';
}

/**
 * `fetch` wrapper for every authenticated ("guarded") call in each app's `lib/*-api.ts` —
 * anything behind `JwtAuthGuard` server-side. On a 401 (the access token expired — they last
 * `JWT_EXPIRES_IN`, 1h by default — or was revoked) it silently calls `POST /auth/refresh` and
 * retries the request once with the new token, so an active user isn't bounced to sign-in mid-
 * session (docs/TO-RESOLVE.md #34 / group 12 #2). Only if the refresh itself fails — the refresh
 * cookie is missing, expired, or revoked (e.g. logout-all, password change on another device) —
 * does it clear the session and redirect to `/`. The caller's own `if (!response.ok) throw`
 * still sees whatever the final response was.
 *
 * Deliberately NOT used for `login`/`register`/the Google OAuth exchange (a 401 there means wrong
 * credentials or an invalid one-time code, not an expired session), the password change (a 401
 * there is handled in `password-change.ts`, which uses `refreshAccessToken` itself), or a request
 * fired from a `pagehide` listener. `logout()` also skips it: its callers already run the
 * clear-and-redirect sequence in a `finally` block.
 * @param input - Same as `fetch`'s first argument.
 * @param init - Same as `fetch`'s second argument.
 */
export async function authorizedFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const response = await fetch(input, init);
  if (response.status !== 401 || typeof window === 'undefined') return response;

  const refreshUrl = refreshUrlFor(input);
  const newToken = refreshUrl ? await refreshAccessToken(refreshUrl) : null;
  if (!newToken) {
    signOutLocally();
    return response;
  }

  // Retry once with the fresh token. If even that is a 401, the session really is unusable.
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${newToken}`);
  const retried = await fetch(input, { ...init, headers });
  if (retried.status === 401) signOutLocally();
  return retried;
}
