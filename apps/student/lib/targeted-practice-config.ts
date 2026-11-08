import type { PracticeConfig } from '@topsprep/types';

/**
 * Hands a `PracticeConfig` from Practice setup (`app/practice/setup/page.tsx`) to the session
 * page (`app/practice/targeted/page.tsx`) it navigates to. `sessionStorage`, not a query string
 * or router state: Next's App Router has no navigation-state mechanism, and a `subtopicIds`
 * array of Topic ids would make an unwieldy URL — this matches the same tab-scoped-storage
 * convention `use-adaptive-practice-session.ts` already uses for session resume.
 */
const STORAGE_KEY = 'topsprep_targeted_practice_config';

/** Item count for a single-topic practice pick (Study Plan lesson, dashboard Focus Area card,
 *  Progress's "Biggest gain"/Knowledge Map rows) — `SessionMode.STUDY_AREA` was cut from the
 *  schema (`CLOSED_DECISIONS.md`, DATABASE 2026-10-31/11-03), so these all route through a
 *  one-topic TARGETED config instead of a dedicated Study Area session. */
const SINGLE_TOPIC_PRACTICE_COUNT = 10;

/** @description Builds the one-topic `PracticeConfig` every "practice this topic" entry point
 *  (Study Plan, dashboard, Progress) hands to `writePendingTargetedConfig`. */
export function singleTopicPracticeConfig(domainCode: string, topicId: string): PracticeConfig {
  return {
    domain: domainCode,
    subtopicIds: [topicId],
    types: [],
    count: SINGLE_TOPIC_PRACTICE_COUNT,
    timeLimitMin: 0,
    check: 'each',
  };
}

/** @description Stores the config right before navigating to `/practice/targeted`. */
export function writePendingTargetedConfig(config: PracticeConfig): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Private mode / storage blocked — the targeted page will show its "no setup found" error.
  }
}

/** Last raw value read and its parsed config — see `readPendingTargetedConfig`. */
let cachedRaw: string | null = null;
let cachedConfig: PracticeConfig | null = null;

/**
 * @description Reads the config written by `writePendingTargetedConfig`. Deliberately not
 * cleared after reading — `useAdaptivePracticeSession`'s resume-by-storage-key needs the same
 * config to still be here across a reload of `/practice/targeted` while that session is open.
 * Returns the same object for as long as the stored text is unchanged: the targeted page reads it
 * through `useSyncExternalStore`, which re-renders forever if every read hands back a fresh object.
 */
export function readPendingTargetedConfig(): PracticeConfig | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cachedConfig = raw ? (JSON.parse(raw) as PracticeConfig) : null;
    }
    return cachedConfig;
  } catch {
    return null;
  }
}
