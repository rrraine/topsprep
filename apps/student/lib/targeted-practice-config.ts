import type { PracticeConfig } from '@topsprep/types';

/**
 * Hands a `PracticeConfig` from Practice setup (`app/practice/setup/page.tsx`) to the session
 * page (`app/practice/targeted/page.tsx`) it navigates to. `sessionStorage`, not a query string
 * or router state: Next's App Router has no navigation-state mechanism, and a `subtopicIds`
 * array of Topic ids would make an unwieldy URL — this matches the same tab-scoped-storage
 * convention `use-adaptive-practice-session.ts` already uses for session resume.
 */
const STORAGE_KEY = 'topsprep_targeted_practice_config';

/** @description Stores the config right before navigating to `/practice/targeted`. */
export function writePendingTargetedConfig(config: PracticeConfig): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Private mode / storage blocked — the targeted page will show its "no setup found" error.
  }
}

/**
 * @description Reads the config written by `writePendingTargetedConfig`. Deliberately not
 * cleared after reading — `useAdaptivePracticeSession`'s resume-by-storage-key needs the same
 * config to still be here across a reload of `/practice/targeted` while that session is open.
 */
export function readPendingTargetedConfig(): PracticeConfig | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PracticeConfig) : null;
  } catch {
    return null;
  }
}
