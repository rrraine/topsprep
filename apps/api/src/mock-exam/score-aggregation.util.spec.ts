import { describe, expect, it } from 'vitest';
import {
  aggregateEstimatedScore,
  examHistoryScore,
  masteryImpliedScore,
} from './score-aggregation.util.js';

describe('masteryImpliedScore', () => {
  it('is 0 when no subject has an estimate yet', () => {
    const percents = new Map([
      ['M1', null],
      ['M2', null],
      ['M3', null],
      ['M4', null],
    ] as const);

    expect(masteryImpliedScore(percents)).toBe(0);
  });

  it('scales each subject by its official point weight and sums, ignoring subjects with no estimate', () => {
    const percents = new Map([
      ['M1', 80], // 0.8 * 365 = 292
      ['M2', null],
      ['M3', 50], // 0.5 * 235 = 117.5
      ['M4', 0],
    ] as const);

    expect(masteryImpliedScore(percents)).toBe(410); // round(292 + 117.5 + 0)
  });

  it('clamps at the official 1000-point total', () => {
    const percents = new Map([
      ['M1', 100],
      ['M2', 100],
      ['M3', 100],
      ['M4', 100],
    ] as const);

    expect(masteryImpliedScore(percents)).toBe(1000);
  });
});

describe('examHistoryScore', () => {
  it('is null with no attempts', () => {
    expect(examHistoryScore([])).toBeNull();
  });

  it('equals the single attempt when there is only one', () => {
    expect(
      examHistoryScore([{ projectedScore: 500, generatedAt: new Date('2026-10-01T00:00:00Z') }]),
    ).toBe(500);
  });

  it('weights more recent attempts more heavily, regardless of input order', () => {
    const older = { projectedScore: 400, generatedAt: new Date('2026-09-01T00:00:00Z') };
    const newer = { projectedScore: 800, generatedAt: new Date('2026-10-01T00:00:00Z') };

    const ascending = examHistoryScore([older, newer])!;
    const descending = examHistoryScore([newer, older])!;

    expect(ascending).toBe(descending);
    // Weighted mean leaning toward the newer attempt, strictly between the two raw scores but
    // past their midpoint (600).
    expect(ascending).toBeGreaterThan(600);
    expect(ascending).toBeLessThan(800);
  });
});

describe('aggregateEstimatedScore', () => {
  it('is practice-only with zero Mock Exam attempts', () => {
    expect(aggregateEstimatedScore(300, [])).toEqual({ score: 300, basis: 'practice-only' });
  });

  it('partially blends with a single attempt', () => {
    // examConfidence = 1/3: round((1/3)*600 + (2/3)*300) = 400.
    const result = aggregateEstimatedScore(300, [
      { projectedScore: 600, generatedAt: new Date('2026-10-01T00:00:00Z') },
    ]);

    expect(result).toEqual({ score: 400, basis: 'blended' });
  });

  it('fully trusts exam history at FULL_CONFIDENCE_EXAM_COUNT attempts of equal score', () => {
    const reports = Array.from({ length: 3 }, (_, index) => ({
      projectedScore: 600,
      generatedAt: new Date(2026, 9, index + 1),
    }));

    expect(aggregateEstimatedScore(100, reports)).toEqual({ score: 600, basis: 'exam-history' });
  });

  it('never exceeds the 1000-point scale even with a high mastery score and exam history', () => {
    const reports = [{ projectedScore: 1000, generatedAt: new Date('2026-10-01T00:00:00Z') }];

    expect(aggregateEstimatedScore(1000, reports).score).toBe(1000);
  });
});
