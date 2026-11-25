export type PracticeSessionMode =
  'Zen Mode' | 'Mock Exam' | 'Practice' | 'Practical Playground' | 'TOPCIT Simulation Exam';

/** One row in the "Recent Sessions" list. */
export interface PracticeRecentSession {
  id: string;
  /** e.g. "Zen Session #3", "Mock Exam #1", or a Targeted session's topic name. */
  label: string;
  mode: PracticeSessionMode;
  /** Pre-formatted score line shown directly under the title — e.g. "87%" (Zen/Targeted) or
   *  "920 / 1000" (Mock Exam); `"—"` when nothing was graded yet. */
  scoreLabel: string;
  /** Pre-formatted display date — "Today", "Yesterday", or e.g. "Aug 20" otherwise. */
  dateLabel: string;
  /** Pre-formatted display time, e.g. "9:12 AM". */
  timeLabel: string;
  questionCount: number;
  /** Graded answers correct, or the projected score's share of 1000 for a Mock Exam; `null`
   *  when nothing in the session was graded. */
  accuracyPercent: number | null;
  /** Where the row leads — a Mock Exam's result page, or the generic Results page
   *  (`/sessions/:id/results`) for every other mode. */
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
