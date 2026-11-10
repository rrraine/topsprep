import { describe, expect, it } from 'vitest';
import { DESCRIPTIVE_RUBRIC } from '@topsprep/types';
import {
  fromStaticRubric,
  scoreRubric,
  sumRubricPoints,
  toQualityLevel,
} from './rubric-score.util.js';

describe('toQualityLevel', () => {
  it('maps an AI percentage to a quality level against the one fixed standard', () => {
    expect(toQualityLevel(92)).toBe('excellent');
    expect(toQualityLevel(80)).toBe('satisfactory');
    expect(toQualityLevel(60)).toBe('unsatisfactory');
    expect(toQualityLevel(45)).toBe('poor');
    expect(toQualityLevel(30)).toBe('incorrect');
  });

  it('gives excellent at 90 and above, not just a perfect 100', () => {
    expect(toQualityLevel(100)).toBe('excellent');
    expect(toQualityLevel(90)).toBe('excellent');
    expect(toQualityLevel(89)).toBe('satisfactory');
  });
});

describe('fromStaticRubric', () => {
  it('splits the Description rubric into the spec’s 12/9/6/3 of 30', () => {
    expect(fromStaticRubric(DESCRIPTIVE_RUBRIC, 30).map((row) => row.points)).toEqual([
      12, 9, 6, 3,
    ]);
  });
});

describe('scoreRubric', () => {
  it('turns match percentages into level credit × points, and treats a missing row as 0%', () => {
    const criteria = fromStaticRubric(DESCRIPTIVE_RUBRIC, 30);
    const scores = scoreRubric(
      criteria,
      new Map([
        ['conceptual-accuracy', { matchPercent: 100 }],
        ['completeness', { matchPercent: 86 }],
        ['application-justification', { matchPercent: 70 }],
      ]),
    );

    expect(scores.map((score) => [score.level, score.pointsAwarded])).toEqual([
      ['excellent', 12],
      ['satisfactory', 7.2],
      ['unsatisfactory', 3],
      ['incorrect', 0],
    ]);
    expect(sumRubricPoints(scores)).toBe(22.2);
  });
});
