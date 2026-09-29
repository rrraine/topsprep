// Bayesian Knowledge Tracing constants for the Diagnostic Placement Assessment's initial mastery
// calculation (the Knowledge Map's first-ever numbers). Standard literature defaults
// (Corbett & Anderson-style): a modest prior that a student already knows a skill, and slip/guess
// rates tuned to this app's 4-option MCQ diagnostic. Deliberately no P(T) (learning-transition)
// term here — a placement pretest has no instruction between items, so only the Bayesian evidence
// update runs per response. P(T) becomes relevant once a later ticket adds recompute-after-every-
// response for Study Area/Zen Mode, where real learning happens between observations.
export const BKT_PRIOR_L0 = 0.3;
export const BKT_SLIP = 0.1;
export const BKT_GUESS = 0.25;

/**
 * @description One BKT evidence-update step: the posterior probability the student knows the
 * skill, given a prior estimate and one observed correct/incorrect response. Standard BKT
 * formula, no transition term (see file-level comment).
 */
export function bktPosterior(priorL: number, isCorrect: boolean): number {
  if (isCorrect) {
    const numerator = priorL * (1 - BKT_SLIP);
    return numerator / (numerator + (1 - priorL) * BKT_GUESS);
  }
  const numerator = priorL * BKT_SLIP;
  return numerator / (numerator + (1 - priorL) * (1 - BKT_GUESS));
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
