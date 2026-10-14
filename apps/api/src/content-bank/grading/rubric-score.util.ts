import {
  LENIENCY_THRESHOLDS,
  RUBRIC_QUALITY_CREDIT,
  type ContentBankRubric,
  type LeniencyLevel,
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
 * @description Maps the AI's 0–100 match percentage to a quality level through the item's
 * leniency (`LENIENCY_THRESHOLDS`) — the same percentage can be Excellent when lenient and only
 * Satisfactory when strict.
 */
export function toQualityLevel(matchPercent: number, leniency: LeniencyLevel): RubricQualityLevel {
  const thresholds = LENIENCY_THRESHOLDS[leniency];
  if (matchPercent >= thresholds.excellent) return 'excellent';
  if (matchPercent >= thresholds.satisfactory) return 'satisfactory';
  if (matchPercent >= thresholds.unsatisfactory) return 'unsatisfactory';
  if (matchPercent >= thresholds.poor) return 'poor';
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
 * @description An admin-authored Performance rubric (UML/Diagram, Case Analysis). Rows keep their
 * authored proportions but are rescaled so they sum to `rubric.maxPoints` exactly — an admin's
 * criteria won't always add up to the item's total by hand.
 */
export function fromItemRubric(rubric: ContentBankRubric): ScorableCriterion[] {
  const authoredTotal = rubric.criteria.reduce((sum, row) => sum + Math.max(0, row.points), 0);
  const scale = authoredTotal > 0 ? rubric.maxPoints / authoredTotal : 0;
  return rubric.criteria.map((row) => ({
    id: row.id,
    label: row.label,
    points: Math.max(0, row.points) * scale,
    levels: {
      excellent: row.excellent,
      satisfactory: row.satisfactory,
      unsatisfactory: row.unsatisfactory,
      poor: row.poor,
      incorrect: row.incorrect,
    },
  }));
}

/**
 * @description Scores each criterion from the AI's match percentages:
 * percentage → leniency → quality level → `RUBRIC_QUALITY_CREDIT` × the row's points. Deterministic
 * — the AI only supplies percentages, never points.
 */
export function scoreRubric(
  criteria: ScorableCriterion[],
  leniency: LeniencyLevel,
  matches: Map<string, { matchPercent: number; comment: string | null }>,
): RubricCriterionScore[] {
  return criteria.map((criterion) => {
    const match = matches.get(criterion.id) ?? { matchPercent: 0, comment: null };
    const level = toQualityLevel(match.matchPercent, leniency);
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
