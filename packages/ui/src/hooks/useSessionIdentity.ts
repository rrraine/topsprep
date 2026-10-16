import { useMemo, useSyncExternalStore } from 'react';
import { getSessionIdentity, type SessionIdentity } from '../lib/session';

// The identity cookie only changes on sign-in/sign-out, both of which navigate away — nothing to
// subscribe to while a page is mounted.
const NOOP_SUBSCRIBE = (): (() => void) => () => {};
const readCookieString = (): string => document.cookie;
const readServerCookieString = (): string => '';

/**
 * @description Hydration-safe read of the signed-in user's identity cookie. The server can't see
 * browser cookies, so it renders with `null`; reading the cookie directly during render made the
 * client's first render differ (e.g. sidebar initials "AS" vs. the server's "—") and React threw a
 * hydration mismatch. `useSyncExternalStore` returns the server snapshot during hydration, so the
 * first client render matches, then swaps in the real identity straight after. Use this instead
 * of calling `getSessionIdentity()` in a component body.
 */
export function useSessionIdentity(): SessionIdentity | null {
  const cookieString = useSyncExternalStore(
    NOOP_SUBSCRIBE,
    readCookieString,
    readServerCookieString,
  );
  // Keyed on the raw cookie string (a stable primitive) so the parsed object keeps its identity
  // across re-renders.
  return useMemo(() => (cookieString ? getSessionIdentity() : null), [cookieString]);
}
