import {
  RUBRIC_QUALITY_CREDIT,
  RUBRIC_QUALITY_THRESHOLDS,
  type RubricCriterionScore,
  type RubricQualityLevel,
  type StaticRubricCriterion,
} from '@topsprep/types';
import { roundPoints } from './text-match.util.js';

/** A rubric row with its point value resolved for one specific item. */
export interface ScorableCriterion {
  id: string;
  label: string;
  points: number;
  levels: Record<RubricQualityLevel, string>;
}

/**
 * @description Maps the AI's 0–100 match percentage to a quality level through one fixed
 * standard (`RUBRIC_QUALITY_THRESHOLDS`) — no per-item leniency pick (removed; a redesigned
 * rubric is deferred, see `TO-RESOLVE.md`).
 */
export function toQualityLevel(matchPercent: number): RubricQualityLevel {
  if (matchPercent >= RUBRIC_QUALITY_THRESHOLDS.excellent) return 'excellent';
  if (matchPercent >= RUBRIC_QUALITY_THRESHOLDS.satisfactory) return 'satisfactory';
  if (matchPercent >= RUBRIC_QUALITY_THRESHOLDS.unsatisfactory) return 'unsatisfactory';
  if (matchPercent >= RUBRIC_QUALITY_THRESHOLDS.poor) return 'poor';
  return 'incorrect';
}

/** A static rubric (Description, Programming) resolved against `totalPoints` via each row's
 *  `weightPercent` — e.g. Description's 40% Conceptual Accuracy row is 12 of 30 points. */
export function fromStaticRubric(
  rubric: readonly StaticRubricCriterion[],
  totalPoints: number,
): ScorableCriterion[] {
  return rubric.map((criterion) => ({
    id: criterion.id,
    label: criterion.label,
    points: (totalPoints * criterion.weightPercent) / 100,
    levels: criterion.levels,
  }));
}

/**
 * @description Scores each criterion from the AI's match percentages:
 * percentage → quality level → `RUBRIC_QUALITY_CREDIT` × the row's points. Deterministic — the AI
 * only supplies percentages, never points.
 */
export function scoreRubric(
  criteria: ScorableCriterion[],
  matches: Map<string, { matchPercent: number; comment: string | null }>,
): RubricCriterionScore[] {
  return criteria.map((criterion) => {
    const match = matches.get(criterion.id) ?? { matchPercent: 0, comment: null };
    const level = toQualityLevel(match.matchPercent);
    return {
      criterionId: criterion.id,
      label: criterion.label,
      maxPoints: roundPoints(criterion.points),
      matchPercent: match.matchPercent,
      level,
      pointsAwarded: roundPoints(criterion.points * RUBRIC_QUALITY_CREDIT[level]),
      comment: match.comment,
    };
  });
}

export function sumRubricPoints(scores: RubricCriterionScore[]): number {
  return roundPoints(scores.reduce((sum, score) => sum + score.pointsAwarded, 0));
}
