export type PracticeSessionMode = 'Zen Mode' | 'Mock Exam';

/** One row in the "Recent Sessions" list. */
export interface PracticeRecentSession {
  id: string;
  /** e.g. "Mixed Topics" or "Full Practice Test". */
  label: string;
  mode: PracticeSessionMode;
  /** Pre-formatted display date, e.g. "Aug 20, 2026". */
  dateLabel: string;
  questionCount: number;
  accuracyPercent: number;
}

/**
 * Full payload for the Practice Area overview endpoint. The Zen Mode / Mock Exam cards
 * themselves are static marketing copy (no per-student data), so they aren't part of this
 * contract — only `recentSessions` (empty until the student has completed a session) and
 * `isZenModeRecommended`, which stays `false` until the adaptive engine (TOPS-AI, Sprint 3) can
 * actually justify a "Recommended" ribbon.
 */
export interface PracticeAreaOverview {
  recentSessions: PracticeRecentSession[];
  isZenModeRecommended: boolean;
}
