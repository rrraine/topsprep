'use client';

import { useCallback, useState, useSyncExternalStore } from 'react';

const STORAGE_KEY = 'pebble-dark';

// The theme never changes outside this hook's own `setDark` calls — nothing external to
// subscribe to (same reasoning as `useSessionIdentity`'s NOOP_SUBSCRIBE).
const NOOP_SUBSCRIBE = (): (() => void) => () => {};
const readDomDark = (): boolean => document.documentElement.getAttribute('data-theme') === 'dark';
const readServerDark = (): boolean => false;

function applyTheme(dark: boolean): void {
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  try {
    window.localStorage.setItem(STORAGE_KEY, dark ? '1' : '0');
  } catch {
    // Private windows / blocked storage — theme just won't persist across visits.
  }
}

/**
 * @description Reads/writes the student app's dark-mode preference (Standards §2.5: Account →
 * Dark mode, persisted in `localStorage['pebble-dark']`, applied via `data-theme` on `<html>`).
 * The *first paint* value comes from the inline script in `app/layout.tsx` (so there's no flash
 * of the wrong theme before React hydrates); this hook's initial read uses `useSyncExternalStore`
 * (like `useSessionIdentity`) so that hydration-safe value matches what the server rendered
 * instead of needing an effect (which would cascade an extra render — see
 * react-hooks/set-state-in-effect). Every `setDark` call after that is plain local state, since
 * this hook is the only writer.
 */
export function useTheme(): { dark: boolean; setDark: (dark: boolean) => void } {
  const initialDark = useSyncExternalStore(NOOP_SUBSCRIBE, readDomDark, readServerDark);
  const [override, setOverride] = useState<boolean | null>(null);

  const setDark = useCallback((next: boolean) => {
    applyTheme(next);
    setOverride(next);
  }, []);

  return { dark: override ?? initialDark, setDark };
}
