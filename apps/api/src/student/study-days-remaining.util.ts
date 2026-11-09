import { startOfDayInTimeZoneUtc, startOfStudyDay, toStudyDayKey } from '../progress-sync/index.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Monday-first weekday index (0 = Mon … 6 = Sun) for `instant`'s calendar day in
 *  `STUDY_DAY_TIME_ZONE`, matching `StudyPlanPreferences.studyDays`'s indexing. */
function studyWeekdayIndex(instant: Date): number {
  const [year, month, day] = toStudyDayKey(instant).split('-').map(Number) as [
    number,
    number,
    number,
  ];
  const sundayFirstDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay(); // 0=Sun … 6=Sat
  return (sundayFirstDay + 6) % 7;
}

/**
 * @description How many of the student's own study days (`User.studyDays`) are still ahead of the
 * exam — from today (inclusive) through the day before the exam date, matching the Study
 * Roadmap's "last day of suggesting is the day before the exam" rule (`exam-countdown.util.ts`'s
 * `examHasPassed`). This is what the roadmap paces its daily lesson count against, not raw
 * calendar days: a student who only studies 3 days a week needs more packed into each of those
 * days than one studying all 7, and a day they've marked as rest shouldn't count toward the pace
 * at all.
 * @param now - Injected for testability.
 * @param targetExamDate - `User.targetExamDate` (or its custom override), or `null` if not set.
 * @param studyDays - `User.studyDays`, Monday-first (index 0 = Mon … 6 = Sun).
 * @returns `null` when no exam date is set; `0` once the exam date has arrived or passed.
 */
export function studyDaysUntilExam(
  now: Date,
  targetExamDate: Date | null,
  studyDays: boolean[],
): number | null {
  if (!targetExamDate) return null;

  const examInstant = startOfDayInTimeZoneUtc(
    targetExamDate.getUTCFullYear(),
    targetExamDate.getUTCMonth() + 1,
    targetExamDate.getUTCDate(),
  );

  let cursor = startOfStudyDay(now);
  let count = 0;
  while (cursor.getTime() < examInstant.getTime()) {
    if (studyDays[studyWeekdayIndex(cursor)]) count++;
    cursor = new Date(cursor.getTime() + MS_PER_DAY);
  }
  return count;
}
