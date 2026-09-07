/**
 * The pilot's target audience is entirely Philippines-based (Filipino BSIT/BSCS students), so a
 * fixed study-day timezone is used for calendar bucketing rather than the API server's local
 * `TZ` — matching this constant, not deriving it from the deployment environment, keeps a
 * student's streak stable regardless of where the backend happens to run. `completedAt` itself
 * stays a real UTC instant (`@db.Timestamptz(3)`); only the *day bucket* a instant falls into is
 * computed in this timezone.
 */
export const STUDY_DAY_TIME_ZONE = 'Asia/Manila';

const STUDY_DAY_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: STUDY_DAY_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** @description Buckets a UTC instant into its `YYYY-MM-DD` calendar day in `STUDY_DAY_TIME_ZONE`. */
export function toStudyDayKey(instant: Date): string {
  return STUDY_DAY_FORMATTER.format(instant);
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * @description Builds `days` consecutive study-day keys ending at (and including) the study day
 * containing `from`, newest first. Walks by real UTC milliseconds rather than
 * `Date.setDate(getDate() - 1)`, so it isn't affected by the server process's own local calendar.
 */
export function studyDayKeysBackFrom(from: Date, days: number): string[] {
  return Array.from({ length: days }, (_, index) => {
    const instant = new Date(from.getTime() - index * MS_PER_DAY);
    return toStudyDayKey(instant);
  });
}
