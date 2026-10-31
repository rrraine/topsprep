export type TopcitGoalLevel = 1 | 2 | 3 | 4 | 5;

/**
 * Single source of truth for goal-level display labels — onboarding's goal-level picker and the
 * TOPCIT Countdown card must never drift apart on wording, since both describe the same
 * `User.goalCompetencyLevel`/`CompetencyLevel.competencyCode` value.
 */
export const TOPCIT_GOAL_LEVEL_LABELS: Record<TopcitGoalLevel, string> = {
  5: 'Level 5 — Expert',
  4: 'Level 4 — Proficient',
  3: 'Level 3 — Competent',
  2: 'Level 2 — Advanced Beginner',
  1: 'Level 1 — Novice',
};

/** @param level - A `User.goalCompetencyLevel` value, or `null` if the student hasn't set a goal
 *  yet. */
export function topcitGoalLevelLabel(level: number | null | undefined): string | null {
  if (level === null || level === undefined) return null;
  return TOPCIT_GOAL_LEVEL_LABELS[level as TopcitGoalLevel] ?? null;
}
