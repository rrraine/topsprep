import { describe, expect, it } from 'vitest';
import {
  groupByDisplayNumber,
  countResultNumbers,
  filterResultRowsByNumber,
  groupResultRows,
  numberPosition,
  resultNumberStatus,
  locateSlot,
  numberAnsweredState,
  numberIndexSets,
  numberRowTypeLabel,
  openSlotOfNumber,
  paperSummaryLabel,
  partIndexSet,
  partLabel,
  partVerdicts,
  pointsLabel,
  questionProgressLabel,
  resultSubtotalLabel,
  resultTileLabel,
  resumeTarget,
  stepNumber,
} from './simulation-exam-numbers';

// A small paper: Q1 (5), Q2 in 3 parts (10, 20, 20), Q3 (30), Q4 in 2 parts (30, 50).
const PAPER = [
  { displayNumber: 1, partNumber: null, points: 5 },
  { displayNumber: 2, partNumber: 1, points: 10 },
  { displayNumber: 2, partNumber: 2, points: 20 },
  { displayNumber: 2, partNumber: 3, points: 20 },
  { displayNumber: 3, partNumber: null, points: 30 },
  { displayNumber: 4, partNumber: 1, points: 30 },
  { displayNumber: 4, partNumber: 2, points: 50 },
];

describe('groupByDisplayNumber', () => {
  it('puts the parts of one original number together, with the summed points', () => {
    expect(groupByDisplayNumber(PAPER)).toEqual([
      { number: 1, slotIndexes: [0], points: 5 },
      { number: 2, slotIndexes: [1, 2, 3], points: 50 },
      { number: 3, slotIndexes: [4], points: 30 },
      { number: 4, slotIndexes: [5, 6], points: 80 },
    ]);
  });

  it('numbers slots by position when the paper carries no numbers', () => {
    expect(groupByDisplayNumber([{ points: 5 }, { points: 10 }])).toEqual([
      { number: 1, slotIndexes: [0], points: 5 },
      { number: 2, slotIndexes: [1], points: 10 },
    ]);
  });

  it('returns no groups for an empty paper', () => {
    expect(groupByDisplayNumber([])).toEqual([]);
  });
});

describe('numberAnsweredState', () => {
  const groups = groupByDisplayNumber(PAPER);
  it('is none, partial or complete from its parts', () => {
    expect(numberAnsweredState(groups[1]!, new Set())).toBe('none');
    expect(numberAnsweredState(groups[1]!, new Set([2]))).toBe('partial');
    expect(numberAnsweredState(groups[1]!, new Set([1, 2, 3]))).toBe('complete');
  });

  it('treats a single-part number as complete once answered', () => {
    expect(numberAnsweredState(groups[0]!, new Set([0]))).toBe('complete');
  });
});

describe('numberIndexSets', () => {
  it('gives the complete, partial and flagged numbers by group index', () => {
    const groups = groupByDisplayNumber(PAPER);
    const sets = numberIndexSets(groups, new Set([0, 1, 4, 5, 6]), new Set([3]));
    expect([...sets.complete]).toEqual([0, 2, 3]);
    expect([...sets.partial]).toEqual([1]);
    expect([...sets.flagged]).toEqual([1]);
  });
});

describe('locateSlot', () => {
  const groups = groupByDisplayNumber(PAPER);
  it('finds the number and part a paper slot belongs to', () => {
    expect(locateSlot(groups, 0)).toEqual({ groupIndex: 0, partIndex: 0 });
    expect(locateSlot(groups, 3)).toEqual({ groupIndex: 1, partIndex: 2 });
    expect(locateSlot(groups, 6)).toEqual({ groupIndex: 3, partIndex: 1 });
  });

  it('falls back to the first number for an unknown slot', () => {
    expect(locateSlot(groups, 99)).toEqual({ groupIndex: 0, partIndex: 0 });
  });
});

describe('stepNumber', () => {
  it('moves one number either way and stops at the ends', () => {
    expect(stepNumber(1, 1, 4)).toBe(2);
    expect(stepNumber(3, 1, 4)).toBe(3);
    expect(stepNumber(0, -1, 4)).toBe(0);
    expect(stepNumber(2, -1, 4)).toBe(1);
  });
});

describe('openSlotOfNumber', () => {
  const groups = groupByDisplayNumber(PAPER);
  it('reopens the part last viewed on that number', () => {
    expect(openSlotOfNumber(groups[1]!, new Set(), 2)).toBe(3);
  });

  it('otherwise opens the first unanswered part, else the first part', () => {
    expect(openSlotOfNumber(groups[1]!, new Set([1]))).toBe(2);
    expect(openSlotOfNumber(groups[1]!, new Set([1, 2, 3]))).toBe(1);
  });

  it('ignores a remembered part the number does not have', () => {
    expect(openSlotOfNumber(groups[0]!, new Set(), 4)).toBe(0);
  });
});

describe('resumeTarget', () => {
  const groups = groupByDisplayNumber(PAPER);
  it('opens on the first unanswered part of the first unfinished number', () => {
    expect(resumeTarget(groups, new Set([0, 1]))).toEqual({ groupIndex: 1, partIndex: 1 });
    expect(resumeTarget(groups, new Set())).toEqual({ groupIndex: 0, partIndex: 0 });
  });

  it('opens on the last number when everything is answered', () => {
    expect(resumeTarget(groups, new Set([0, 1, 2, 3, 4, 5, 6]))).toEqual({
      groupIndex: 3,
      partIndex: 0,
    });
  });
});

describe('partIndexSet / partVerdicts', () => {
  const group = groupByDisplayNumber(PAPER)[1]!;
  it('maps passing slots to their part positions', () => {
    expect([...partIndexSet(group, (slot) => slot === 2 || slot === 3)]).toEqual([1, 2]);
  });

  it('gives a verdict per graded part and skips ungraded or unanswered parts', () => {
    const gradings: Record<number, { status: string; pointsAwarded?: number | null }> = {
      1: { status: 'graded', pointsAwarded: 4 },
      2: { status: 'graded', pointsAwarded: 0 },
      3: { status: 'ungraded', pointsAwarded: null },
    };
    expect([...partVerdicts(group, (slot) => gradings[slot])]).toEqual([
      [0, true],
      [1, false],
    ]);
  });
});

describe('labels', () => {
  it('names parts, points and progress', () => {
    expect(partLabel(2)).toBe('Subquestion 2');
    expect(pointsLabel(30)).toBe('30 points');
    expect(pointsLabel(1)).toBe('1 point');
    expect(questionProgressLabel(19, 20)).toBe('Question 19 of 20');
    expect(paperSummaryLabel(20, 520)).toBe('20 questions · 520 points');
    expect(paperSummaryLabel(1, 5)).toBe('1 question · 5 points');
  });

  it('labels a list row by its type, or its part count', () => {
    expect(numberRowTypeLabel(['Multiple choice'])).toBe('Multiple choice');
    expect(
      numberRowTypeLabel(['Critical thinking', 'Critical thinking', 'Critical thinking']),
    ).toBe('3 parts');
  });
});

describe('groupResultRows', () => {
  const rows = [
    { index: 1, displayNumber: 1, partNumber: null, points: 5, maxPoints: 5 },
    { index: 2, displayNumber: 2, partNumber: 1, points: 10, maxPoints: 10 },
    { index: 3, displayNumber: 2, partNumber: 2, points: 12.25, maxPoints: 20 },
    { index: 4, displayNumber: 2, partNumber: 3, points: 0, maxPoints: 20 },
  ];

  it('groups result rows by number with the subtotal', () => {
    const groups = groupResultRows(rows);
    expect(
      groups.map((group) => [group.number, group.rows.length, group.points, group.maxPoints]),
    ).toEqual([
      [1, 1, 5, 5],
      [2, 3, 22.25, 50],
    ]);
  });

  it('keeps rows without a number as their own entries, numbered by index', () => {
    expect(groupResultRows([{ index: 7, points: 1, maxPoints: 5 }])).toEqual([
      { number: 7, rows: [{ index: 7, points: 1, maxPoints: 5 }], points: 1, maxPoints: 5 },
    ]);
  });

  it('writes the subtotal and tile labels', () => {
    const groups = groupResultRows(rows);
    expect(resultSubtotalLabel(groups[1]!)).toBe('Question 2 — 22.25 / 50 pts');
    expect(resultTileLabel(rows[2]!)).toBe('2.2');
    expect(resultTileLabel(rows[0]!)).toBe('1');
    expect(resultTileLabel({ index: 9 })).toBe('9');
  });
});

describe('result number status and counts', () => {
  const row = (
    index: number,
    displayNumber: number | undefined,
    status: 'right' | 'wrong' | 'self' | 'unanswered',
  ): {
    index: number;
    displayNumber?: number;
    partNumber: number | null;
    points: number;
    maxPoints: number;
    status: 'right' | 'wrong' | 'self' | 'unanswered';
  } => ({ index, displayNumber, partNumber: null, points: 0, maxPoints: 1, status });

  // 1 right | 2 parts right+right | 3 parts right+wrong | 4 parts wrong+unanswered |
  // 5 parts unanswered x2 | 6 single unanswered | 7 parts self+right | 8 parts self+self
  const rows = [
    row(1, 1, 'right'),
    row(2, 2, 'right'),
    row(3, 2, 'right'),
    row(4, 3, 'right'),
    row(5, 3, 'wrong'),
    row(6, 4, 'wrong'),
    row(7, 4, 'unanswered'),
    row(8, 5, 'unanswered'),
    row(9, 5, 'unanswered'),
    row(10, 6, 'unanswered'),
    row(11, 7, 'self'),
    row(12, 7, 'right'),
    row(13, 8, 'self'),
    row(14, 8, 'self'),
  ];

  it('is right only when every gradable part is right, ignoring self-checked parts', () => {
    const status = (n: number): string =>
      resultNumberStatus(rows.filter((r) => r.displayNumber === n));
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(status)).toEqual([
      'right',
      'right',
      'wrong',
      'wrong',
      'unanswered',
      'unanswered',
      'right',
      'self',
    ]);
  });

  it('counts numbers, folding unanswered into wrong like the row filter does', () => {
    expect(countResultNumbers(rows)).toEqual({ all: 8, right: 3, wrong: 4, unanswered: 2 });
  });

  it('counts unnumbered rows one each', () => {
    expect(countResultNumbers([row(1, undefined, 'right'), row(2, undefined, 'wrong')])).toEqual({
      all: 2,
      right: 1,
      wrong: 1,
      unanswered: 0,
    });
  });

  it('filters whole numbers, keeping every part of a matching number', () => {
    expect(filterResultRowsByNumber(rows, 'wrong').map((r) => r.index)).toEqual([
      4, 5, 6, 7, 8, 9, 10,
    ]);
    expect(filterResultRowsByNumber(rows, 'right').map((r) => r.index)).toEqual([1, 2, 3, 11, 12]);
    expect(filterResultRowsByNumber(rows, 'all')).toHaveLength(14);
  });

  it('positions a row by its number within a filtered list', () => {
    const wrong = filterResultRowsByNumber(rows, 'wrong');
    expect(numberPosition(wrong, 7)).toEqual({ position: 2, total: 4 });
    expect(numberPosition(wrong, 10)).toEqual({ position: 4, total: 4 });
    expect(numberPosition(wrong, 999)).toEqual({ position: 1, total: 4 });
  });
});
