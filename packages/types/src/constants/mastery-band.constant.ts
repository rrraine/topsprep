import type { MasteryBand } from '../interfaces/admin-dashboard.interface.js';

/**
 * Cut-offs for the Weak / Building / Strong labels on a 0–1 `masteryEstimate` (Pebble UI Design
 * Standards §2.3): Weak below 55%, Building 55–74%, Strong 75% and up. One definition so the Admin
 * dashboard and any future view that uses these labels can't disagree.
 */
export const MASTERY_BAND_THRESHOLDS = {
  /** Estimates below this are Weak. */
  weakBelow: 0.55,
  /** Estimates at or above this are Strong. */
  strongFrom: 0.75,
} as const;

/**
 * Fewest students a topic or module needs before the Admin dashboard shows its Weak / Building /
 * Strong split. Below this the split stays hidden, so a small group's numbers can't point back to
 * one student and a handful of answers can't read as "the class".
 */
export const MIN_STUDENTS_FOR_COHORT_STATS = 5;

/**
 * @description Weak / Building / Strong label for a 0–1 mastery estimate.
 * @param estimate - A `masteryEstimate` between 0 and 1.
 */
export function toMasteryBand(estimate: number): MasteryBand {
  if (estimate < MASTERY_BAND_THRESHOLDS.weakBelow) return 'weak';
  if (estimate < MASTERY_BAND_THRESHOLDS.strongFrom) return 'building';
  return 'strong';
}
