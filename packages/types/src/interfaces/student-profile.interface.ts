// `firstName`/`lastName`/`email` all source from `SafeUser` (docs/TO-RESOLVE.md #14 — Auth owns
// the `users` table; `firstName`/`lastName` are real, editable columns as of that fix).
export interface StudentProfileIdentity {
  firstName: string | null;
  lastName: string | null;
  email: string | null;
}

/** Profile header's stat row. */
export interface StudentProfileStats {
  studyStreakDays: number;
  sessionCount: number;
  /** Pre-formatted, e.g. "Aug 2026". `null` until account-creation date is available here. */
  memberSinceLabel: string | null;
}

/**
 * The raw exam-date/goal-level pick, for the Profile page's Exam Goal editor to pre-select the
 * matching option — distinct from `StudentDashboardCountdown`, which only exposes the *derived*
 * countdown (days/hours/minutes, pre-formatted labels), not values a `<select>` can match against.
 * `targetExamDate` is `YYYY-MM-DD` (calendar date only, matching `ExamDateOption.isoDate`).
 */
export interface StudentProfileExamGoal {
  targetExamDate: string | null;
  goalCompetencyLevel: number | null;
}

/**
 * Full payload for the Student profile overview endpoint. `program` (e.g. "BSCS 3-A") has no
 * backend field yet. `university` is the student's school (`User.school`) and `region` a
 * `PH_REGIONS` code (`User.region`) — both `null` until set; they group the Benchmark tab's
 * "My school"/"My region". Student ID, Course, and Year & Section are intentionally NOT part of
 * this contract: those fields have no backend source at all.
 */
export interface StudentProfileOverview {
  /** `false` for a Google-only account — Privacy then offers "Set a password" instead of "Change". */
  hasPassword: boolean;
  identity: StudentProfileIdentity;
  program: string | null;
  university: string | null;
  region: string | null;
  stats: StudentProfileStats;
  examGoal: StudentProfileExamGoal;
}
