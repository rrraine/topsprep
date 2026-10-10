import { describe, expect, it } from 'vitest';
import { DESCRIPTION_RUBRIC, PROGRAMMING_RUBRIC, type ContentBankRubric } from '@topsprep/types';
import {
  fromItemRubric,
  fromStaticRubric,
  scoreRubric,
  sumRubricPoints,
  toQualityLevel,
} from './rubric-score.util.js';

describe('toQualityLevel', () => {
  it('maps the same AI percentage differently per leniency', () => {
    expect(toQualityLevel(92, 'lenient')).toBe('excellent');
    expect(toQualityLevel(92, 'standard')).toBe('satisfactory');
    expect(toQualityLevel(92, 'strict')).toBe('satisfactory');

    expect(toQualityLevel(80, 'lenient')).toBe('satisfactory');
    expect(toQualityLevel(80, 'standard')).toBe('unsatisfactory');
    expect(toQualityLevel(80, 'strict')).toBe('unsatisfactory');

    expect(toQualityLevel(45, 'lenient')).toBe('poor');
    expect(toQualityLevel(45, 'standard')).toBe('poor');
    expect(toQualityLevel(45, 'strict')).toBe('incorrect');
  });

  it('only gives excellent at 100 outside lenient grading', () => {
    expect(toQualityLevel(100, 'strict')).toBe('excellent');
    expect(toQualityLevel(99, 'standard')).toBe('satisfactory');
  });
});

describe('fromStaticRubric', () => {
  it('splits the Description rubric into the spec’s 12/9/6/3 of 30', () => {
    expect(fromStaticRubric(DESCRIPTION_RUBRIC, 30).map((row) => row.points)).toEqual([
      12, 9, 6, 3,
    ]);
  });

  it('gives the Programming rubric 60% of a Coding item’s total (test cases are the rest)', () => {
    const rows = fromStaticRubric(PROGRAMMING_RUBRIC, 100);
    expect(rows.reduce((sum, row) => sum + row.points, 0)).toBe(60);
  });
});

describe('fromItemRubric', () => {
  it("rescales an admin's criteria so they sum to the item's maxPoints", () => {
    const rubric: ContentBankRubric = {
      gradingLevel: 'standard',
      maxPoints: 60,
      criteria: [
        {
          id: 'a',
          label: 'A',
          points: 10,
          excellent: '',
          satisfactory: '',
          unsatisfactory: '',
          poor: '',
          incorrect: '',
        },
        {
          id: 'b',
          label: 'B',
          points: 30,
          excellent: '',
          satisfactory: '',
          unsatisfactory: '',
          poor: '',
          incorrect: '',
        },
      ],
    };

    expect(fromItemRubric(rubric).map((row) => row.points)).toEqual([15, 45]);
  });
});

describe('scoreRubric', () => {
  it('turns match percentages into level credit × points, and treats a missing row as 0%', () => {
    const criteria = fromStaticRubric(DESCRIPTION_RUBRIC, 30);
    const scores = scoreRubric(
      criteria,
      'standard',
      new Map([
        ['conceptual-accuracy', { matchPercent: 100, comment: 'Precise.' }],
        ['completeness', { matchPercent: 86, comment: null }],
        ['application-justification', { matchPercent: 70, comment: null }],
      ]),
    );

    expect(scores.map((score) => [score.level, score.pointsAwarded])).toEqual([
      ['excellent', 12],
      ['satisfactory', 7.65],
      ['unsatisfactory', 4.2],
      ['incorrect', 0],
    ]);
    expect(scores[0]?.comment).toBe('Precise.');
    expect(sumRubricPoints(scores)).toBe(23.85);
  });
});
