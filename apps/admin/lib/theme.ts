'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { THEME_STORAGE_KEY } from '../app/constants/theme.constant';

function readIsDark(): boolean {
  return document.documentElement.dataset.theme === 'dark';
}

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

/**
 * @description Reads and sets the Pebble theme. The `data-theme` attribute on `<html>` is the
 * single source of truth, so every component using this hook (the Settings toggle, the sign-in
 * screen's theme button) stays in sync without a context provider.
 * @returns Whether dark mode is on, and a setter that applies and saves the choice.
 */
export function useTheme(): { isDark: boolean; setDark: (dark: boolean) => void } {
  const isDark = useSyncExternalStore(subscribe, readIsDark, () => false);

  const setDark = useCallback((dark: boolean): void => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    try {
      localStorage.setItem(THEME_STORAGE_KEY, dark ? '1' : '0');
    } catch {
      // Private mode or blocked storage: the theme still applies for this visit.
    }
  }, []);

  return { isDark, setDark };
}
