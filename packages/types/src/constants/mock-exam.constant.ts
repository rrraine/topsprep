import type { TopcitModuleCode } from '../interfaces/student-dashboard.interface.js';

/** One official TOPCIT subject's share of a full exam (topcit.or.kr/introduction/question.do). */
export interface MockExamSubjectBlueprint {
  code: TopcitModuleCode;
  name: string;
  itemCount: number;
  /** Official points this subject contributes to the 1000-point scale. */
  points: number;
  /** Competency domain shown on the result page. */
  area: 'Technology' | 'Business & Strategy';
}

/** The official TOPCIT structure every Mock Exam reproduces: 75 items, 1000 points. */
export const MOCK_EXAM_SUBJECTS: readonly MockExamSubjectBlueprint[] = [
  { code: 'M1', name: 'Software Development', itemCount: 21, points: 365, area: 'Technology' },
  { code: 'M2', name: 'Data Management', itemCount: 19, points: 265, area: 'Technology' },
  {
    code: 'M3',
    name: 'Systems Architecture & Information Security',
    itemCount: 18,
    points: 235,
    area: 'Technology',
  },
  { code: 'M4', name: 'IT Business', itemCount: 17, points: 135, area: 'Business & Strategy' },
];

export const MOCK_EXAM_TOTAL_ITEMS = 75;
export const MOCK_EXAM_TOTAL_POINTS = 1000;
/** Official sitting time — 2 h 30 min. */
export const MOCK_EXAM_DURATION_SECONDS = 150 * 60;

/** Official score-weight share per question type (%), used to aim each subject's type mix.
 *  `PERFORMANCE` was dropped from the schema entirely, and `CRITICAL_THINKING` has no paper slot
 *  — these three don't sum to 100% on their own (the official exam's remaining 48% was
 *  Performance's share), but `typeQuotas` only ever normalizes by their own sum, so that's fine. */
export const MOCK_EXAM_TYPE_SCORE_WEIGHTS = {
  MCQ: 19,
  SHORT_ANSWER: 12,
  DESCRIPTION: 21,
} as const;

/** No confidence-interval model exists yet (DATA-MODEL.md has no basis for one) — the Progress
 *  page's "likely range" band is this fixed margin around the latest projected score. */
export const MOCK_EXAM_SCORE_RANGE_MARGIN = 25;

/** The Benchmark tab's "My region"/"My school" groups need at least this many other students
 *  before showing any numbers — below it, a group's averages could give away one classmate's
 *  score. ("All users" shows from the first other student, as it always has.) */
export const MOCK_EXAM_BENCHMARK_MIN_GROUP_SIZE = 5;

/** Lowest projected score for each TOPCIT level, 1 → 5 (0–199, 200–399, … 800–1000). */
export const TOPCIT_LEVEL_SCORE_FLOORS = [0, 200, 400, 600, 800] as const;

/** TOPCIT level (1–5) for a 0–1000 projected score. */
export function topcitLevelForScore(score: number): number {
  let level = 1;
  TOPCIT_LEVEL_SCORE_FLOORS.forEach((floor, index) => {
    if (score >= floor) level = index + 1;
  });
  return level;
}
