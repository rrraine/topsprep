import { describe, expect, it } from 'vitest';
import {
  BKT_GUESS,
  BKT_PRIOR_L0,
  BKT_SLIP,
  bktPosterior,
  computeInitialMasteryEstimate,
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
