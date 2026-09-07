import type { StudentDashboardCountdown } from '@topsprep/types';
import { topcitGoalLevelLabel } from '@topsprep/types';
import { STUDY_DAY_TIME_ZONE } from '../progress-sync/index.js';

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const MS_PER_DAY = 24 * MS_PER_HOUR;

const EXAM_DATE_LABEL_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: STUDY_DAY_TIME_ZONE,
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});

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
function startOfDayInTimeZoneUtc(year: number, month: number, day: number): Date {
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
 * @description Derives the TOPCIT Countdown card's data from the student's `targetExamDate`
 * (`@db.Date`, so its UTC Y/M/D components ARE the calendar date — no timezone shift to undo)
 * and `goalLevel`. The exam is treated as starting at 00:00 `STUDY_DAY_TIME_ZONE` (Asia/Manila) —
 * TOPCIT's real sitting time isn't modeled anywhere, and this stays consistent with how the Study
 * Streak already buckets calendar days. A date already in the past clamps to all-zero rather than
 * going negative.
 * @param targetExamDate - `User.targetExamDate`, or `null` if not set yet.
 * @param goalLevel - `User.goalLevel`, or `null` if not set yet.
 * @param now - Injected for testability.
 */
export function toExamCountdown(
  targetExamDate: Date | null,
  goalLevel: number | null,
  now: Date,
): StudentDashboardCountdown {
  const goalLevelLabel = topcitGoalLevelLabel(goalLevel);

  if (!targetExamDate) {
    return { days: 0, hours: 0, minutes: 0, examDateLabel: null, goalLevelLabel };
  }

  const examDateLabel = EXAM_DATE_LABEL_FORMATTER.format(targetExamDate);
  const examInstant = startOfDayInTimeZoneUtc(
    targetExamDate.getUTCFullYear(),
    targetExamDate.getUTCMonth() + 1,
    targetExamDate.getUTCDate(),
  );

  const remainingMs = Math.max(0, examInstant.getTime() - now.getTime());
  const days = Math.floor(remainingMs / MS_PER_DAY);
  const hours = Math.floor((remainingMs % MS_PER_DAY) / MS_PER_HOUR);
  const minutes = Math.floor((remainingMs % MS_PER_HOUR) / MS_PER_MINUTE);

  return { days, hours, minutes, examDateLabel, goalLevelLabel };
}

/** @description Whole calendar days until the exam — the dashboard's top-level `daysUntilExam`,
 * derived from the same countdown so the two fields can never disagree. */
export function daysUntilExamFrom(countdown: StudentDashboardCountdown): number | null {
  return countdown.examDateLabel === null ? null : countdown.days;
}
