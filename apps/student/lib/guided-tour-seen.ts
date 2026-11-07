// Prefix for the per-account, per-tab localStorage flag. Keyed by email so two students sharing a
// device don't skip each other's first-visit tour, and by tab so each screen's tour auto-plays
// once on its own.
const TOUR_SEEN_KEY_PREFIX = 'topsprep.tourSeen:';

/**
 * @description Whether this device has already auto-played the given tab's guided tour for the
 * given account. Deliberately not a database column (the tour gates nothing server-side); clearing
 * site data just means the tour auto-plays once more. `false` when storage is unavailable, so the
 * tour plays rather than silently never showing.
 * @param email - The signed-in student's email.
 * @param tab - The `GUIDED_TOURS` key for the current screen (e.g. `'dashboard'`).
 */
export function hasSeenTourOnDevice(email: string, tab: string): boolean {
  try {
    return (
      window.localStorage.getItem(`${TOUR_SEEN_KEY_PREFIX}${email.toLowerCase()}:${tab}`) === '1'
    );
  } catch {
    return false;
  }
}

/**
 * @description Remembers, on this device only, that the given account's given-tab tour has
 * already auto-played — so later visits to that tab don't replay it. Storage failures (private
 * mode, blocked storage) are ignored for the same reason as `hasSeenTourOnDevice`.
 * @param email - The signed-in student's email.
 * @param tab - The `GUIDED_TOURS` key for the current screen (e.g. `'dashboard'`).
 */
export function rememberTourSeen(email: string, tab: string): void {
  try {
    window.localStorage.setItem(`${TOUR_SEEN_KEY_PREFIX}${email.toLowerCase()}:${tab}`, '1');
  } catch {
    // Best-effort — see above.
  }
}
