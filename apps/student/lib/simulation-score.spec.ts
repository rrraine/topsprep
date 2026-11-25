import { describe, expect, it } from 'vitest';
import { resultsScoreSummary, simulationScoreSummary } from './simulation-score';

describe('simulationScoreSummary', () => {
  it('shows earned over the paper total, not over what was answered', () => {
    const summary = simulationScoreSummary({ earned: 12, paperTotal: 510, ungradedCount: 0 });
    expect(summary.earnedLabel).toBe('12 / 510 pts');
    expect(summary.percentLabel).toBe('2%');
    expect(summary.ungradedNote).toBeNull();
  });

  it('flags how many questions were not graded without changing the denominator', () => {
    const summary = simulationScoreSummary({ earned: 100, paperTotal: 510, ungradedCount: 2 });
    expect(summary.earnedLabel).toBe('100 / 510 pts');
    expect(summary.ungradedNote).toBe('2 questions were not graded and score 0 for now.');
  });

  it('uses the singular for one ungraded question', () => {
    expect(
      simulationScoreSummary({ earned: 0, paperTotal: 510, ungradedCount: 1 }).ungradedNote,
    ).toBe('1 question was not graded and scores 0 for now.');
  });

  it('never mentions a level or readiness', () => {
    const summary = simulationScoreSummary({ earned: 300, paperTotal: 510, ungradedCount: 3 });
    expect(JSON.stringify(summary)).not.toMatch(/level|readiness/i);
  });

  it('guards a zero paper total', () => {
    expect(
      simulationScoreSummary({ earned: 0, paperTotal: 0, ungradedCount: 0 }).percentLabel,
    ).toBe('0%');
  });
});

describe('resultsScoreSummary', () => {
  const items = [
    { status: 'right', points: 5, maxPoints: 5 },
    { status: 'wrong', points: 0, maxPoints: 5 },
    { status: 'self', points: 0, maxPoints: 20 },
  ] as const;

  it('keeps the existing rule for ordinary sessions: ungraded items drop out of the total', () => {
    expect(resultsScoreSummary(items, undefined)).toEqual({
      earned: 5,
      total: 10,
      simulation: null,
    });
  });

  it('uses the paper total for a simulation, never the sum over viewed items', () => {
    const result = resultsScoreSummary([items[0]], 510);
    expect(result.earned).toBe(5);
    expect(result.total).toBe(510);
    expect(result.simulation?.earnedLabel).toBe('5 / 510 pts');
  });

  it('counts ungraded items for a simulation without adding their max to earned', () => {
    const result = resultsScoreSummary(items, 510);
    expect(result.earned).toBe(5);
    expect(result.total).toBe(510);
    expect(result.simulation?.ungradedNote).toBe('1 question was not graded and scores 0 for now.');
  });
});
