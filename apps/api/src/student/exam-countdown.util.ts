import type { StudentDashboardCountdown } from '@topsprep/types';
import { topcitGoalLevelLabel } from '@topsprep/types';
import { STUDY_DAY_TIME_ZONE, startOfDayInTimeZoneUtc } from '../progress-sync/index.js';

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const MS_PER_DAY = 24 * MS_PER_HOUR;

const EXAM_DATE_LABEL_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: STUDY_DAY_TIME_ZONE,
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});

/** Prototype's countdown-card date format ("Sun, Nov 22") for an exam within the next year —
 *  the weekday reads naturally at that distance; past a year it stops being useful, so the full
 *  "month day, year" label takes over instead. */
const EXAM_DATE_LABEL_FORMATTER_SHORT = new Intl.DateTimeFormat('en-US', {
  timeZone: STUDY_DAY_TIME_ZONE,
  weekday: 'short',
  month: 'short',
  day: 'numeric',
});

const DAYS_PER_YEAR = 365;

/**
 * @description Derives the TOPCIT Countdown card's data from the student's `targetExamDate`
 * (`@db.Date`, so its UTC Y/M/D components ARE the calendar date — no timezone shift to undo)
 * and `goalCompetencyLevel`. The exam is treated as starting at 00:00 `STUDY_DAY_TIME_ZONE` (Asia/Manila) —
 * TOPCIT's real sitting time isn't modeled anywhere, and this stays consistent with how the Study
 * Streak already buckets calendar days. A date already in the past clamps `days`/`hours`/`minutes`
 * to all-zero rather than going negative, but `examHasPassed` still distinguishes that clamped
 * "zero" from a real "today is (or is after) the exam date" — the Study Roadmap stops
 * recommending new topics as of the exam day itself, not just the day after.
 * @param targetExamDate - `User.targetExamDate`, or `null` if not set yet.
 * @param goalCompetencyLevel - `User.goalCompetencyLevel`, or `null` if not set yet.
 * @param now - Injected for testability.
 */
export function toExamCountdown(
  targetExamDate: Date | null,
  goalCompetencyLevel: number | null,
  now: Date,
): StudentDashboardCountdown {
  const goalLevelLabel = topcitGoalLevelLabel(goalCompetencyLevel);

  if (!targetExamDate) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      examDateLabel: null,
      goalLevelLabel,
      examHasPassed: false,
    };
  }

  const examInstant = startOfDayInTimeZoneUtc(
    targetExamDate.getUTCFullYear(),
    targetExamDate.getUTCMonth() + 1,
    targetExamDate.getUTCDate(),
  );
  // True as soon as the exam's calendar day (00:00 Asia/Manila) has started — the exam day itself
  // counts as "passed" for recommendation purposes, not just the day after it.
  const examHasPassed = now.getTime() >= examInstant.getTime();

  const remainingMs = Math.max(0, examInstant.getTime() - now.getTime());
  const days = Math.floor(remainingMs / MS_PER_DAY);
  const hours = Math.floor((remainingMs % MS_PER_DAY) / MS_PER_HOUR);
  const minutes = Math.floor((remainingMs % MS_PER_HOUR) / MS_PER_MINUTE);
  const examDateLabel =
    days < DAYS_PER_YEAR
      ? EXAM_DATE_LABEL_FORMATTER_SHORT.format(targetExamDate)
      : EXAM_DATE_LABEL_FORMATTER.format(targetExamDate);

  return { days, hours, minutes, examDateLabel, goalLevelLabel, examHasPassed };
}

/** @description Whole calendar days until the exam — the dashboard's top-level `daysUntilExam`,
 * derived from the same countdown so the two fields can never disagree. */
export function daysUntilExamFrom(countdown: StudentDashboardCountdown): number | null {
  return countdown.examDateLabel === null ? null : countdown.days;
}
