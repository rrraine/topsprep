export type PracticeSessionMode = 'Zen Mode' | 'Study Area' | 'Mock Exam';

/** One row in the "Recent Sessions" list. */
export interface PracticeRecentSession {
  id: string;
  /** e.g. "Mixed Topics" or "Full Practice Test". */
  label: string;
  mode: PracticeSessionMode;
  /** Pre-formatted display date, e.g. "Aug 20, 2026". */
  dateLabel: string;
  questionCount: number;
  /** Earned points as a percentage of scored points, or the projected score's share of 1000 for a
   *  Mock Exam; `null` when nothing in the session was scored. */
  accuracyPercent: number | null;
  /** Where the row leads — a result/review page for a completed session. */
  href: string | null;
}

/**
 * `GET /student/practice/overview`. The Zen Mode / Mock Exam cards themselves are static copy, so
 * only `recentSessions` (completed sessions, most recent first) and `isZenModeRecommended` — true
 * when the student hasn't done mixed practice this study week — are per-student data.
 */
export interface PracticeAreaOverview {
  recentSessions: PracticeRecentSession[];
  isZenModeRecommended: boolean;
}
