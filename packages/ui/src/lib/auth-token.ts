/**
 * Client-side storage for the JWT access token issued by `POST /auth/login` /
 * `POST /auth/register` (`AuthSession.accessToken`). `sessionStorage`, not `localStorage` — this
 * is a short-lived token (`JWT_EXPIRES_IN`, default 1h) meant to live only for the current tab
 * session; the longer-lived refresh token already lives in an httpOnly cookie set directly by the
 * backend (docs/ARCHITECTURE.md §9) and is never touched here.
 *
 * Kept dependency-free (no React, no Next imports), same convention as `session.ts`.
 */

const ACCESS_TOKEN_STORAGE_KEY = 'topsprep_access_token';

/** @description Persists the access token after a successful sign-in/sign-up. Browser-only. */
export function setAccessToken(token: string): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, token);
}

/** @description Reads the stored access token, or `null` if none is stored (not signed in yet,
 * or the tab session ended). Browser-only. */
export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
}

/** @description Clears the stored access token, e.g. on sign-out or a 401 response. Browser-only. */
export function clearAccessToken(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
}

const HANDOFF_HASH_PREFIX = '#token=';

/**
 * @description Builds the `#token=` URL fragment a cross-app sign-in handoff appends to the
 * destination app's URL (see `apps/student/app/page.tsx`/`apps/admin/app/page.tsx`). `sessionStorage`
 * is origin-scoped, so the access token set on one app's origin (e.g. the Student app, port 3000)
 * never carries over to the other app's origin (the Admin app, port 3001) on a plain
 * `window.location.href` handoff — the destination app would otherwise land on a dashboard with no
 * token, 401 on its first guarded call, and get bounced straight back to its own sign-in screen by
 * `authorizedFetch`. A URL fragment is never sent to the server (so it's not logged/visible to
 * `proxy.ts`) but does survive the server-side redirect each app's `proxy.ts` issues from `/` to
 * its dashboard, since a redirect's `Location` header carries no fragment of its own and browsers
 * re-apply the original one.
 * @param accessToken - The just-issued access token to carry across the handoff.
 */
export function buildHandoffHash(accessToken: string): string {
  return `${HANDOFF_HASH_PREFIX}${encodeURIComponent(accessToken)}`;
}

/**
 * @description Reads a `#token=` fragment left by `buildHandoffHash` off the current URL and
 * stores it as this origin's access token. Call this synchronously in the landing page's component
 * body (not inside a `useEffect`) so it runs during the render phase, before any child component's
 * effect fires a guarded fetch — effects only run after the whole tree commits, so a same-render
 * synchronous call here is guaranteed to win that race regardless of nesting. Only touches
 * `sessionStorage`, which is safe during render; removing the fragment from the URL is
 * `stripHandoffHash`'s job, in an effect. Idempotent — re-renders before the strip just store the
 * same token again. Browser-only.
 */
export function consumeHandoffToken(): void {
  if (typeof window === 'undefined') return;
  const { hash } = window.location;
  if (!hash.startsWith(HANDOFF_HASH_PREFIX)) return;

  setAccessToken(decodeURIComponent(hash.slice(HANDOFF_HASH_PREFIX.length)));
}

/**
 * @description Removes a `#token=` fragment from the URL so a refresh/share doesn't re-expose the
 * token. Call it from a `useEffect` in the same page that calls `consumeHandoffToken`, never
 * during render: Next.js syncs its router state on `history.replaceState`, and that state update
 * during another component's render triggers React's "Cannot update a component (`Router`) while
 * rendering a different component" error. A no-op when there's no fragment. Browser-only.
 */
export function stripHandoffHash(): void {
  if (typeof window === 'undefined') return;
  if (!window.location.hash.startsWith(HANDOFF_HASH_PREFIX)) return;

  window.history.replaceState(null, '', window.location.pathname + window.location.search);
}

/**
 * @description Builds the `Authorization` header for an authenticated `fetch` call — spread it
 * into `headers`. Returns `{}` when no token is stored yet, so the request goes out
 * header-less and the backend's `JwtAuthGuard` rejects it with its normal 401, rather than this
 * throwing before the request is even made.
 */
export function authHeader(): Record<string, string> {
  const token = getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
