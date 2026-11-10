import type { MockExamBenchmark } from './mock-exam.interface.js';

/** One weekday cell in the Weekly Progress strip (Mon–Sun). */
export interface StudentDashboardWeeklyDay {
  /** Single-letter weekday label, e.g. "M", "T". */
  label: string;
  /** Whether the student studied at all that day. `false` for future days and no-data days alike. */
  active: boolean;
}

/** "Your Goal" widget inside the welcome card, and the Dashboard's Goal tab (SCREEN_SPECS S4). */
export interface StudentDashboardGoal {
  /** e.g. "Level 3 — Competent". `null` until the student has a goal level set. */
  levelLabel: string | null;
  /** The Mock-Exam-only Estimated TOPCIT Score — `null` until the student's first attempt. See
   *  `roughPracticeProgress` for the separate, always-available practice signal. */
  currentPoints: number | null;
  targetPoints: number;
  pointsToNextLevel: number;
  /** +42 / −10 vs an earlier Mock Exam score — `null` together with `scoreChangeSinceLabel`
   *  until there's an earlier attempt to compare with. */
  scoreChangePoints: number | null;
  /** e.g. "since Oct 1" — paired with `scoreChangePoints`. */
  scoreChangeSinceLabel: string | null;
  /** Overall mastery progress toward the goal level — average current mastery across the M1–M4
   *  modules (`StudentDashboardCompetencyProfile.modules`) against the goal's required mastery
   *  (`StudentDashboardCompetencyProfile.targetPercent`). `percent` is truthfully 0 — not `null`
   *  — until the student has answered at least one question in any module; `targetPercent` is
   *  always known, so the bar still renders in that empty state. */
  masteryProgress: { percent: number; targetPercent: number };
  /** A separate, always-available rough estimate from practice mastery alone (Zen/Targeted
   *  evidence only, never Mock Exam) — present even before `currentPoints` exists. Unofficial;
   *  shown as a fainter fill alongside the Mock-Exam score, never blended into it. */
  roughPracticeProgress: number;
}

/** "Today's Mission" card. */
export interface StudentDashboardMission {
  /** The mission's topic — starts a one-topic TARGETED practice session. `null` when there's no
   *  pick yet. */
  topicId: string | null;
  /** The mission topic's domain code, e.g. "M3" — pairs with `topicId` to build that session's
   *  `PracticeConfig`. `null` alongside `topicId`. */
  domainCode: TopcitModuleCode | null;
  /** e.g. "M3 · Networking Fundamentals". `null` until the AI recommender has a pick. */
  moduleLabel: string | null;
  isPriority: boolean;
  description: string | null;
  /** e.g. "Recommended because M3 is currently your weakest area." `null` when there's no basis for a recommendation yet. */
  reasonText: string | null;
  /** This topic's current mastery estimate, 0-100 — shown alongside `reasonText` so a frozen
   *  "Up next" pick still reflects live progress. `null` until the student has a gradable answer
   *  on it. */
  competencyPercent: number | null;
  activityCount: number;
  estimatedMinutes: number;
}

/** "Weekly Progress" card / Dashboard "Week" tab (SCREEN_SPECS S4). */
export interface StudentDashboardWeeklyProgress {
  daysStudied: number;
  totalDaysInWeek: number;
  questionsPracticed: number;
  /** `null` until at least one question has been answered this week. */
  accuracyPercent: number | null;
  days: StudentDashboardWeeklyDay[];
  /** Today's Study Plan queue (`StudyPlanOverview.todayQueue`) — "N / M lessons done today". */
  todayLessonsDone: number;
  todayLessonsPlanned: number;
}

/** "TOPCIT Countdown" card. */
export interface StudentDashboardCountdown {
  days: number;
  hours: number;
  minutes: number;
  /** e.g. "October 10, 2026". `null` until an exam date is set. */
  examDateLabel: string | null;
  /** e.g. "Level 3 — Competent". `null` until a goal level is set. */
  goalLevelLabel: string | null;
  /** `true` once the exam's calendar date has fully elapsed (not just `days === 0`, which is also
   *  true on the exam day itself) — the Study Roadmap stops recommending new topics once this
   *  flips true. Always `false` when no exam date is set. */
  examHasPassed: boolean;
}

/** "7 Day Streak" card. */
export interface StudentDashboardStreak {
  currentStreakDays: number;
  activeDaysThisWeek: number;
  /**
   * 0–3 activity intensity per cell. Outer array is one entry per week (7 weeks, oldest first,
   * most recent week last); each inner array is 7 days, Monday first through Sunday last. So
   * `heatmap[6][0]` is the current week's Monday. Ignored while `hasData` is `false` — every
   * cell renders in the same neutral "not tracked yet" gray instead of an intensity scale.
   */
  heatmap: number[][];
  /** `false` until the practice-history backend has any session data to report. */
  hasData: boolean;
}

export type TopcitModuleCode = 'M1' | 'M2' | 'M3' | 'M4';

/** One row of the "Your TOPCIT Profile" competency breakdown. */
export interface StudentDashboardModuleCompetency {
  code: TopcitModuleCode;
  label: string;
  /** `null` until the student has answered at least one question in this module. */
  percent: number | null;
  /** The same module at the student's baseline (diagnostic, else first recorded) — `null` when
   *  there's nothing earlier to compare with. Always the student's own history (design rule #1). */
  baselinePercent: number | null;
  /** Whether this module is called out as the current focus or the strongest area. */
  status: 'none' | 'focus' | 'best';
}

/** "Your TOPCIT Profile" card: the radar chart + per-module bars. */
export interface StudentDashboardCompetencyProfile {
  modules: StudentDashboardModuleCompetency[];
  /** Mastery the student's goal level asks for — drawn as the goal ring/tick. */
  targetPercent: number;
  /** e.g. "M3 — Systems & Security". `null` until there's enough data to call out a focus area. */
  focusModuleLabel: string | null;
  /** e.g. "M4 — IT Business". `null` until there's enough data to call out a strongest area. */
  strongestModuleLabel: string | null;
}

/**
 * Full payload for the Student dashboard ("Student Home") overview endpoint. Every field has a
 * well-defined empty/zero value (see `EMPTY_STUDENT_DASHBOARD_OVERVIEW` in
 * `apps/student/lib/dashboard-api.ts`), so the page always has something valid to render before
 * the backend ships real data, and each widget degrades independently rather than the whole page
 * needing a single loading/error branch.
 */
export interface StudentDashboardOverview {
  daysUntilExam: number | null;
  goal: StudentDashboardGoal;
  /** Up to 3 topics for the "Up next" carousel, roadmap-priority order. Empty until the roadmap
   *  has a pick. */
  missions: StudentDashboardMission[];
  /** Whether the student has submitted their Diagnostic Assessment (pre-assessment). Drives the
   *  "Up next" carousel's extra Diagnostic Assessment CTA slide — only shown while `false`. */
  hasTakenPreAssessment: boolean;
  /** `false` until the student saves their study plan (still on the every-day / 30 min defaults) —
   *  the "Up next" carousel then leads with a slide prompting them to set it up. */
  studyPlanConfigured: boolean;
  weeklyProgress: StudentDashboardWeeklyProgress;
  countdown: StudentDashboardCountdown;
  streak: StudentDashboardStreak;
  competencyProfile: StudentDashboardCompetencyProfile;
  /** Dashboard Benchmark tab (v4.1) — `null` until the student has submitted a Mock Exam. See
   *  `MockExamBenchmark` (mock-exam.interface.ts) and `CLOSED_DECISIONS.md`. */
  benchmark: MockExamBenchmark | null;
}
