/** The choice value the student app sends for "I don't know". Scores 0. */
export const PRE_ASSESSMENT_IDK_CHOICE = 'idk';

/** Fallback starting belief used only when a domain has literally no possible points to score
 *  (shouldn't happen with the fixed 20-question set, but defensive) — mirrors `BKT_PRIOR_L0` in
 *  the API's bkt.util.ts. Duplicated here (not imported) because this file is shared with the
 *  Roadmap's client-side readiness estimate, which has no BKT access. */
export const PRE_ASSESSMENT_NEUTRAL_PRIOR = 0.3;

/** The most confidence a 20-question diagnostic alone can ever claim, even on a flawless run —
 *  it's a small, broad sample across 4 domains, not a full practice history. A perfect diagnostic
 *  scales to this ceiling; a zero score scales to 0; everything else is a straight line between
 *  the two. Chosen 2026-11-10 after the developer confirmed the two anchor points: 0/20 correct →
 *  0, 20/20 correct → a quarter of the full 1000-point scale. */
export const PRE_ASSESSMENT_PRIOR_CEILING = 0.25;

/**
 * @description Scales a domain's raw diagnostic points-earned ratio linearly down to
 * `PRE_ASSESSMENT_PRIOR_CEILING` — a 20-question broad sample can only ever prove up to that much
 * confidence, in direct proportion to how many points were earned. 0 earned → 0; every point
 * earned → `PRE_ASSESSMENT_PRIOR_CEILING` worth of possible points. No floor: a 0/25 domain result
 * genuinely seeds 0, not a "not that bad, really" default. Shared by the API's BKT seeding
 * (`diagnosticPrior`) and the Roadmap's client-side readiness estimate (`readinessFrom`), which
 * don't otherwise share a scoring path.
 */
export function shrinkDiagnosticRatio(earned: number, possible: number): number {
  if (possible <= 0) return PRE_ASSESSMENT_NEUTRAL_PRIOR;
  const ratio = Math.min(1, Math.max(0, earned / possible));
  return ratio * PRE_ASSESSMENT_PRIOR_CEILING;
}
