/** Exam-date helpers shared by onboarding step 1 and the Account → Study Goal tab. Dates are
 * `YYYY-MM-DD` calendar dates in the student's local time zone — no sitting time is modeled. */

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** How far ahead a custom exam date may be — catches typos like year 20266. */
const MAX_YEARS_AHEAD = 5;

function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Today as `YYYY-MM-DD`, in the student's local time zone. */
export function todayIsoDate(): string {
  return toIsoDate(new Date());
}

/** The latest date a custom exam date may be, as `YYYY-MM-DD`. */
export function latestCustomExamIsoDate(): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() + MAX_YEARS_AHEAD);
  return toIsoDate(date);
}

/** True for a real `YYYY-MM-DD` date from today up to `MAX_YEARS_AHEAD` years ahead. ISO dates
 * compare correctly as strings, so no parsing is needed for the range check. */
export function isValidCustomExamDate(isoDate: string | null): isoDate is string {
  if (!isoDate || !ISO_DATE_PATTERN.test(isoDate)) return false;
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime()) || toIsoDate(parsed) !== isoDate) return false;
  return isoDate >= todayIsoDate() && isoDate <= latestCustomExamIsoDate();
}

/** Keeps only options whose exam date is today or later. */
export function upcomingExamDates<T extends { isoDate: string }>(options: readonly T[]): T[] {
  const today = todayIsoDate();
  return options.filter((option) => option.isoDate >= today);
}

/** `"Nov 26, 2026"` plus the month/day parts for an option tile (`"NOV"`, `"26"`). */
export function formatExamDate(isoDate: string): { label: string; month: string; day: string } {
  const date = new Date(`${isoDate}T00:00:00`);
  return {
    label: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    month: date.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
    day: String(date.getDate()),
  };
}
