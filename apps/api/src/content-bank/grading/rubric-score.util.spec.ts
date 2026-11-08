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
    expect(toQualityLevel(92)).toBe('satisfactory');
    expect(toQualityLevel(80)).toBe('unsatisfactory');
    expect(toQualityLevel(45)).toBe('poor');
    expect(toQualityLevel(30)).toBe('incorrect');
  });

  it('only gives excellent at 100', () => {
    expect(toQualityLevel(100)).toBe('excellent');
    expect(toQualityLevel(99)).toBe('satisfactory');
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
