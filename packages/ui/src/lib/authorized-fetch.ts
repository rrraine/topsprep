import { clearAccessToken } from './auth-token';
import { clearSessionCookie } from './session';

/**
 * `fetch` wrapper for every authenticated ("guarded") call in each app's `lib/*-api.ts` —
 * anything behind `JwtAuthGuard` server-side. Plain `fetch` left a guarded call's 401 (expired
 * JWT, revoked session) with no recovery path: the caller's own `if (!response.ok) throw` still
 * fires exactly as before, but a 401 specifically also clears the stale access token/session
 * cookie and forces a full-page redirect to `/` (the sign-in screen in both apps) first, so the
 * student/admin lands back on a real sign-in form instead of a page stuck rendering an empty/error
 * state forever behind a route guard that only checks the (now-stale) session cookie
 * (docs/TO-RESOLVE.md #34).
 *
 * Deliberately NOT used for `login`/`register`/the Google OAuth exchange (a 401 there means wrong
 * credentials or an invalid one-time code, not an expired session — redirecting would be wrong),
 * or for a request fired from a `pagehide` listener (the page is already tearing down, so kicking
 * off another navigation is meaningless). `logout()` also skips it: its callers already run the
 * identical clear-and-redirect sequence in a `finally` block regardless of whether the request
 * succeeds.
 *
 * This is a stopgap, not the final shape — a future pass (docs/TO-RESOLVE.md group 12 / item #2)
 * is expected to extend this to attempt a silent `POST /auth/refresh` before giving up and
 * redirecting, once that endpoint exists.
 * @param input - Same as `fetch`'s first argument.
 * @param init - Same as `fetch`'s second argument.
 */
export async function authorizedFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const response = await fetch(input, init);

  if (response.status === 401 && typeof window !== 'undefined') {
    clearAccessToken();
    clearSessionCookie();
    window.location.href = '/';
  }

  return response;
}
