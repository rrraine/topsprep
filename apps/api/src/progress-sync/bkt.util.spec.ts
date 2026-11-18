import { describe, expect, it } from 'vitest';
import {
  BKT_GUESS,
  BKT_GUESS_SHORT_ANSWER,
  BKT_LEARN,
  BKT_PRIOR_L0,
  BKT_SLIP,
  bktPosterior,
  bktUpdate,
  BKT_RUBRIC_PASS_RATIO,
  isRubricPass,
  computeInitialMasteryEstimate,
  computeMasteryEstimate,
  diagnosticPrior,
  type BktObservation,
} from './bkt.util.js';

describe('bktPosterior', () => {
  it('raises the estimate on a correct response', () => {
    const posterior = bktPosterior(BKT_PRIOR_L0, true);

    expect(posterior).toBeGreaterThan(BKT_PRIOR_L0);
    // P(L|correct) = L(1-S) / [L(1-S) + (1-L)G]
    const expected =
      (BKT_PRIOR_L0 * (1 - BKT_SLIP)) /
      (BKT_PRIOR_L0 * (1 - BKT_SLIP) + (1 - BKT_PRIOR_L0) * BKT_GUESS);
    expect(posterior).toBeCloseTo(expected, 10);
  });

  it('lowers the estimate on an incorrect response', () => {
    const posterior = bktPosterior(BKT_PRIOR_L0, false);

    expect(posterior).toBeLessThan(BKT_PRIOR_L0);
    // P(L|incorrect) = LS / [LS + (1-L)(1-G)]
    const expected =
      (BKT_PRIOR_L0 * BKT_SLIP) / (BKT_PRIOR_L0 * BKT_SLIP + (1 - BKT_PRIOR_L0) * (1 - BKT_GUESS));
    expect(posterior).toBeCloseTo(expected, 10);
  });

  it('stays within [0, 1] at the extremes', () => {
    expect(bktPosterior(0, true)).toBeCloseTo(0, 10);
    expect(bktPosterior(0, false)).toBeCloseTo(0, 10);
    expect(bktPosterior(1, true)).toBeCloseTo(1, 10);
    expect(bktPosterior(1, false)).toBeCloseTo(1, 10);
  });
});

describe('computeInitialMasteryEstimate', () => {
  it('returns the unmodified prior for a topic with no diagnostic coverage', () => {
    expect(computeInitialMasteryEstimate([])).toBe(BKT_PRIOR_L0);
  });

  it('matches a single hand-computed posterior step', () => {
    expect(computeInitialMasteryEstimate([true])).toBeCloseTo(bktPosterior(BKT_PRIOR_L0, true), 10);
    expect(computeInitialMasteryEstimate([false])).toBeCloseTo(
      bktPosterior(BKT_PRIOR_L0, false),
      10,
    );
  });

  it('converges upward on an all-correct run', () => {
    const estimate = computeInitialMasteryEstimate([true, true, true, true, true]);
    expect(estimate).toBeGreaterThan(0.9);
  });

  it('converges downward on an all-incorrect run', () => {
    const estimate = computeInitialMasteryEstimate([false, false, false, false, false]);
    expect(estimate).toBeLessThan(0.1);
  });

  it('folds sequentially — matches manual step-by-step composition, not a shortcut average', () => {
    const responses = [true, false, true];
    let manual = BKT_PRIOR_L0;
    for (const isCorrect of responses) {
      manual = bktPosterior(manual, isCorrect);
    }

    expect(computeInitialMasteryEstimate(responses)).toBeCloseTo(manual, 10);
  });
});

describe('bktUpdate / computeMasteryEstimate', () => {
  const practice = (isCorrect: boolean): BktObservation => ({
    isCorrect,
    guess: BKT_GUESS,
    isLearningOpportunity: true,
  });

  it('applies the learning transition only after a learning opportunity', () => {
    const posterior = bktPosterior(0.4, true);

    expect(bktUpdate(0.4, { ...practice(true), isLearningOpportunity: false })).toBeCloseTo(
      posterior,
      10,
    );
    expect(bktUpdate(0.4, practice(true))).toBeCloseTo(posterior + (1 - posterior) * BKT_LEARN, 10);
  });

  it('matches the diagnostic-only fold when nothing is a learning opportunity', () => {
    const answers = [true, false, true];
    const observations = answers.map((isCorrect) => ({
      isCorrect,
      guess: BKT_GUESS,
      isLearningOpportunity: false,
    }));

    expect(computeMasteryEstimate(observations)).toBeCloseTo(
      computeInitialMasteryEstimate(answers),
      10,
    );
  });

  it('credits a correct short answer more than a correct MCQ (lower guess rate)', () => {
    expect(bktPosterior(0.3, true, BKT_GUESS_SHORT_ANSWER)).toBeGreaterThan(
      bktPosterior(0.3, true, BKT_GUESS),
    );
  });

  it('lets practice recover from a weak diagnostic', () => {
    const diagnostic: BktObservation[] = [false, false].map((isCorrect) => ({
      isCorrect,
      guess: BKT_GUESS,
      isLearningOpportunity: false,
    }));
    const recovered = computeMasteryEstimate([
      ...diagnostic,
      ...[true, true, true, true].map(practice),
    ]);

    expect(computeMasteryEstimate(diagnostic)).toBeLessThan(0.1);
    expect(recovered).toBeGreaterThan(0.8);
  });
});

describe('isRubricPass', () => {
  it('passes at exactly the pass ratio and above', () => {
    expect(isRubricPass(BKT_RUBRIC_PASS_RATIO * 30, 30)).toBe(true);
    expect(isRubricPass(30, 30)).toBe(true);
  });

  it('fails below the pass ratio', () => {
    expect(isRubricPass(20, 30)).toBe(false);
    expect(isRubricPass(0, 30)).toBe(false);
  });

  it('never passes when the item has no points', () => {
    expect(isRubricPass(0, 0)).toBe(false);
  });
});

describe('diagnosticPrior', () => {
  it('scales the score fraction linearly down to the diagnostic ceiling', () => {
    // 15/25 = 0.6 of the way there, scaled to the 0.25 ceiling: 0.6 * 0.25 = 0.15
    expect(diagnosticPrior(15, 25)).toBeCloseTo(0.15, 10);
  });

  it('hits exactly 0 for a zero result and exactly the ceiling for a flawless one', () => {
    expect(diagnosticPrior(0, 25)).toBe(0);
    expect(diagnosticPrior(25, 25)).toBeCloseTo(0.25, 10);
  });

  it('falls back to the default prior when nothing was possible', () => {
    expect(diagnosticPrior(0, 0)).toBe(BKT_PRIOR_L0);
  });
});

describe('computeMasteryEstimate with a prior', () => {
  it('starts from the given prior instead of the default', () => {
    expect(computeMasteryEstimate([], 0.6)).toBe(0.6);
    expect(computeMasteryEstimate([])).toBe(BKT_PRIOR_L0);
  });
});
