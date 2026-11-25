import type { SessionResultItem } from '@topsprep/types';

/** The display strings a TOPCIT Simulation Exam result shows — raw points only. */
export interface SimulationScoreSummary {
  /** e.g. "12 / 510 pts". */
  earnedLabel: string;
  /** Share of the paper total, rounded to a whole percent, e.g. "2%". */
  percentLabel: string;
  /** How many questions were not graded, or `null` when every answer was graded. */
  ungradedNote: string | null;
}

/**
 * @description Builds a Simulation Exam's score lines: points earned out of the whole paper's
 * points (never out of what was answered), the matching percentage, and a note on questions
 * that could not be graded. Deliberately no TOPCIT level or readiness text.
 * @param input - `earned` points, the `paperTotal`, and how many answered questions went ungraded.
 */
export function simulationScoreSummary(input: {
  earned: number;
  paperTotal: number;
  ungradedCount: number;
}): SimulationScoreSummary {
  const { earned, paperTotal, ungradedCount } = input;
  const percent = paperTotal > 0 ? Math.round((earned / paperTotal) * 100) : 0;
  return {
    earnedLabel: `${earned} / ${paperTotal} pts`,
    percentLabel: `${percent}%`,
    ungradedNote:
      ungradedCount > 0
        ? `${ungradedCount} ${ungradedCount === 1 ? 'question was' : 'questions were'} not graded and ${ungradedCount === 1 ? 'is' : 'are'} not counted.`
        : null,
  };
}

/**
 * @description The Results hero's earned/total points. Ordinary sessions: questions the AI could
 * not grade (`status: 'self'`) drop out of the total. A Simulation Exam (`paperTotal` present):
 * the denominator is always the paper total, and ungraded questions are only counted for the note.
 * @param items - The session's result rows (the whole paper for a simulation).
 * @param paperTotal - `SessionResult.paperTotalPoints`, when present.
 */
export function resultsScoreSummary(
  items: readonly Pick<SessionResultItem, 'status' | 'points' | 'maxPoints'>[],
  paperTotal: number | undefined,
): { earned: number; total: number; simulation: SimulationScoreSummary | null } {
  const scored = items.filter((item) => item.status !== 'self');
  const earned = scored.reduce((sum, item) => sum + item.points, 0);
  if (paperTotal === undefined) {
    return {
      earned,
      total: scored.reduce((sum, item) => sum + item.maxPoints, 0),
      simulation: null,
    };
  }
  return {
    earned,
    total: paperTotal,
    simulation: simulationScoreSummary({
      earned,
      paperTotal,
      ungradedCount: items.length - scored.length,
    }),
  };
}
