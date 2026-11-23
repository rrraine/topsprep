import { authHeader, clearAccessToken, setAccessToken } from './auth-token';
import { clearSessionCookie, renewSessionCookie } from './session';

// Both apps' API_BASE_URL ends in this prefix (apps/api/src/main.ts's global prefix), so the
// refresh endpoint can be derived from any guarded request's own URL — no per-app configuration.
const API_PREFIX = '/api/v1';

// One refresh at a time per tab. The backend rotates the refresh token on every call (the old one
// is revoked), so two parallel refreshes would race: the second would present an already-revoked
// token and fail. Concurrent 401s all wait on this one promise instead.
let refreshInFlight: Promise<string | null> | null = null;

// Cross-tab counterpart of `refreshInFlight`: every tab shares one refresh cookie, so two tabs
// refreshing at once would race the same way. A Web Lock makes the second tab wait; by the time
// it sends its request the browser already holds the first tab's rotated cookie, so it succeeds.
const REFRESH_LOCK_NAME = 'topsprep-auth-refresh';

/**
 * @description Runs `task` while holding the cross-tab refresh lock, or directly where the Web
 * Locks API isn't available (older browsers, non-secure origins) — same behavior as before then.
 */
async function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator === 'undefined' || !navigator.locks) return task();
  return await navigator.locks.request(REFRESH_LOCK_NAME, task);
}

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
 * running share its result, within this tab and (via a Web Lock) across tabs. Resolves to the new
 * access token, or `null` if the refresh failed (cookie missing/expired/revoked, throttled, or
 * network error) — the session is then truly over.
 * @param refreshUrl - The `/auth/refresh` URL for this API.
 */
export function refreshAccessToken(refreshUrl: string): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = withRefreshLock(async (): Promise<string | null> => {
      try {
        const response = await fetch(refreshUrl, { method: 'POST', credentials: 'include' });
        if (!response.ok) return null;
        const body = (await response.json()) as { accessToken?: unknown };
        if (typeof body.accessToken !== 'string') return null;
        setAccessToken(body.accessToken);
        renewSessionCookie();
        return body.accessToken;
      } catch {
        return null;
      }
    }).finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

/**
 * @description Calls `POST /auth/logout` (shared by the Student and Admin apps), which revokes
 * the session server-side — access token and its paired refresh token — and clears the refresh
 * cookie. If the access token has already expired (a 401), it refreshes once and retries:
 * otherwise the server never runs the logout, and the refresh cookie would outlive the sign-out.
 * Throws on a final non-OK response; callers still clear local state in a `finally` regardless.
 * @param apiBaseUrl - The app's `API_BASE_URL`.
 * @param scope - `'all'` to end every session on every device.
 */
export async function logoutSession(apiBaseUrl: string, scope?: 'all'): Promise<void> {
  const url = `${apiBaseUrl}/auth/logout${scope ? `?scope=${scope}` : ''}`;
  const send = (): Promise<Response> =>
    fetch(url, { method: 'POST', credentials: 'include', headers: { ...authHeader() } });

  let response = await send();
  if (response.status === 401) {
    const refreshUrl = refreshUrlFor(url);
    const newToken = refreshUrl ? await refreshAccessToken(refreshUrl) : null;
    // No refresh possible means there's no live session left to revoke — nothing more to do.
    if (!newToken) return;
    response = await send();
  }

  if (!response.ok) {
    throw new Error(`Logout failed: ${response.status}`);
  }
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
 * fired from a `pagehide` listener. Logout uses `logoutSession` instead: it needs the
 * refresh-and-retry, but not the redirect — its callers already clear and redirect in `finally`.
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
