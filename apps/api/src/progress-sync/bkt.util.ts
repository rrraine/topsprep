import {
  PRE_ASSESSMENT_NEUTRAL_PRIOR,
  PRE_ASSESSMENT_PRIOR_CEILING,
  shrinkDiagnosticRatio,
} from '@topsprep/types';

// Bayesian Knowledge Tracing constants. Standard literature defaults (Corbett & Anderson-style): a
// modest prior that a student already knows a skill, and slip/guess rates tuned to this app's
// 4-option MCQ items.
export const BKT_PRIOR_L0 = PRE_ASSESSMENT_NEUTRAL_PRIOR;
/** A pre-assessment prior scales linearly from 0 (nothing earned) up to this ceiling (a flawless
 *  diagnostic) — see `shrinkDiagnosticRatio`. */
export const DIAGNOSTIC_PRIOR_MAX = PRE_ASSESSMENT_PRIOR_CEILING;
export const BKT_SLIP = 0.1;
export const BKT_GUESS = 0.25;

/** P(G) for a short-answer response — far below MCQ's 1-in-4, since a typed answer can't be
 *  picked by chance from a visible list. */
export const BKT_GUESS_SHORT_ANSWER = 0.05;

/**
 * Share of a rubric-graded item's points (Description, Critical Thinking) that counts as a "correct"
 * observation for BKT. These items are partial-credit, so full marks would be too strict; the
 * score itself is still stored and shown as-is — this only derives the binary evidence.
 */
export const BKT_RUBRIC_PASS_RATIO = 0.7;

/**
 * P(T), the learning-transition probability: the chance a student who didn't know the skill learns
 * it between two practice observations. Applies only after Study Area/Zen responses, which show
 * the answer, reference lesson, and explanation right away. The diagnostic pretest (and Mock Exam)
 * gives no feedback between items, so no learning is assumed there — evidence update only.
 */
export const BKT_LEARN = 0.1;

/** One mastery-counting response, as the BKT fold consumes it. */
export interface BktObservation {
  isCorrect: boolean;
  /** P(G) for this response's item type — `BKT_GUESS` (MCQ) or `BKT_GUESS_SHORT_ANSWER`. */
  guess: number;
  /** Whether feedback followed this response (Study Area/Zen), so `BKT_LEARN` applies after it. */
  isLearningOpportunity: boolean;
}

/**
 * @description One BKT evidence-update step: the posterior probability the student knows the
 * skill, given a prior estimate and one observed correct/incorrect response. Standard BKT
 * formula, no transition term — `bktUpdate` adds that.
 */
export function bktPosterior(priorL: number, isCorrect: boolean, guess = BKT_GUESS): number {
  if (isCorrect) {
    const numerator = priorL * (1 - BKT_SLIP);
    return numerator / (numerator + (1 - priorL) * guess);
  }
  const numerator = priorL * BKT_SLIP;
  return numerator / (numerator + (1 - priorL) * (1 - guess));
}

/**
 * @description Full BKT step: evidence update, then — when the response was a learning opportunity
 * — the transition `P(L) + (1 − P(L)) · P(T)`.
 */
export function bktUpdate(priorL: number, observation: BktObservation): number {
  const posterior = bktPosterior(priorL, observation.isCorrect, observation.guess);
  return observation.isLearningOpportunity ? posterior + (1 - posterior) * BKT_LEARN : posterior;
}

/**
 * @description Folds one topic's diagnostic responses, in the order they were answered, into a
 * single initial mastery estimate — starting from `BKT_PRIOR_L0` and applying `bktPosterior` once
 * per response. An empty array (a topic with no diagnostic coverage) returns the unmodified prior.
 */
export function computeInitialMasteryEstimate(orderedIsCorrect: boolean[]): number {
  return orderedIsCorrect.reduce(
    (estimate, isCorrect) => bktPosterior(estimate, isCorrect),
    BKT_PRIOR_L0,
  );
}

/**
 * @description Folds a topic's *entire* mastery-counting history, oldest first, into its current
 * estimate — starting from `prior` (the topic's domain pre-assessment score, or `BKT_PRIOR_L0`
 * for a student who hasn't taken it). Recomputing from the full server-side log keeps the
 * estimate reproducible and never dependent on a client value (D5).
 */
export function computeMasteryEstimate(
  observations: BktObservation[],
  prior: number = BKT_PRIOR_L0,
): number {
  return observations.reduce(bktUpdate, prior);
}

/**
 * @description A domain's pre-assessment score as the BKT starting point for every topic in it:
 * `shrinkDiagnosticRatio` scales the raw earned ÷ possible ratio linearly from 0 up to
 * `DIAGNOSTIC_PRIOR_MAX` — a 5-item domain sample is only a broad, partial signal, so even a
 * flawless result can't claim full confidence, and a zero result seeds a true 0, not a floor.
 */
export function diagnosticPrior(earned: number, possible: number): number {
  return shrinkDiagnosticRatio(earned, possible);
}

/**
 * @description Binary BKT evidence from a rubric score: `true` once the student earned at least
 * `BKT_RUBRIC_PASS_RATIO` of the item's points.
 */
export function isRubricPass(pointsAwarded: number, maxPoints: number): boolean {
  return maxPoints > 0 && pointsAwarded / maxPoints >= BKT_RUBRIC_PASS_RATIO;
}
