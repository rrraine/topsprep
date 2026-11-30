import { describe, expect, it } from 'vitest';
import { countAnsweredNumbers, type SimulationPaperItem } from './simulation-exam.util.js';

const slot = (
  questionId: string,
  position: number,
  displayNumber: number,
  partNumber: number | null,
): SimulationPaperItem => ({ questionId, position, points: 10, displayNumber, partNumber });

// Number 1 single, number 2 with three parts, number 3 single.
const paper = [
  slot('a', 1, 1, null),
  slot('b1', 2, 2, 1),
  slot('b2', 3, 2, 2),
  slot('b3', 4, 2, 3),
  slot('c', 5, 3, null),
];

describe('countAnsweredNumbers', () => {
  it('counts a number answered only when every part is answered', () => {
    expect(countAnsweredNumbers(paper, new Set(['a', 'b1', 'b2', 'b3']))).toEqual({
      answered: 2,
      partial: 0,
    });
  });

  it('reports a number with some parts answered as partial, not answered', () => {
    expect(countAnsweredNumbers(paper, new Set(['b1', 'c']))).toEqual({ answered: 1, partial: 1 });
  });

  it('ignores answered ids that are not on the paper', () => {
    expect(countAnsweredNumbers(paper, new Set(['zzz']))).toEqual({ answered: 0, partial: 0 });
  });

  it('is zero for an empty paper', () => {
    expect(countAnsweredNumbers([], new Set(['a']))).toEqual({ answered: 0, partial: 0 });
  });
});
