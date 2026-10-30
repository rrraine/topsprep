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

const ZONE_PART_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: STUDY_DAY_TIME_ZONE,
  hour12: false,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/**
 * @description Resolves the UTC instant for 00:00 on the given calendar day in `timeZone`.
 * Derives the offset from `Intl` (via a fixed-point iteration on `formatToParts`) rather than
 * hardcoding `+08:00`, so this stays correct even for a timezone with DST or a historical offset
 * change — `STUDY_DAY_TIME_ZONE` (Asia/Manila) happens to have neither, but the derivation
 * shouldn't assume that.
 */
export function startOfDayInTimeZoneUtc(year: number, month: number, day: number): Date {
  let guess = Date.UTC(year, month - 1, day, 0, 0, 0);

  // Two iterations is always enough to converge for any real-world timezone offset.
  for (let i = 0; i < 2; i++) {
    const parts = ZONE_PART_FORMATTER.formatToParts(new Date(guess));
    const get = (type: string): number => Number(parts.find((part) => part.type === type)?.value);
    const wallClockAsUtc = Date.UTC(
      get('year'),
      get('month') - 1,
      get('day'),
      get('hour') % 24,
      get('minute'),
      get('second'),
    );
    const target = Date.UTC(year, month - 1, day, 0, 0, 0);
    guess += target - wallClockAsUtc;
  }

  return new Date(guess);
}

/**
 * @description The instant the current study day began: 00:00 in `STUDY_DAY_TIME_ZONE`.
 */
export function startOfStudyDay(now: Date): Date {
  const [year, month, day] = toStudyDayKey(now).split('-').map(Number) as [number, number, number];
  return startOfDayInTimeZoneUtc(year, month, day);
}

/**
 * @description The instant the current study week began: Monday 00:00 in `STUDY_DAY_TIME_ZONE`.
 * Weeks run Monday–Sunday, matching the dashboard's weekly widgets — the Mock Exam's
 * once-a-week limit resets at this boundary.
 */
export function startOfStudyWeek(now: Date): Date {
  const [year, month, day] = toStudyDayKey(now).split('-').map(Number) as [number, number, number];
  const anchor = new Date(Date.UTC(year, month - 1, day));
  const daysSinceMonday = (anchor.getUTCDay() + 6) % 7;
  const monday = new Date(anchor.getTime() - daysSinceMonday * MS_PER_DAY);
  return startOfDayInTimeZoneUtc(
    monday.getUTCFullYear(),
    monday.getUTCMonth() + 1,
    monday.getUTCDate(),
  );
}
