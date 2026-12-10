import { describe, expect, it } from 'vitest';
import type { ShortAnswerContentData } from '@topsprep/types';
import { attributeSetOf, gradeShortAnswer, shortAnswerPoints } from './short-answer.grader.js';
import { normalizeAnswerText } from './text-match.util.js';

describe('normalizeAnswerText', () => {
  it('folds case, accents, and punctuation but keeps C++/C#', () => {
    expect(normalizeAnswerText('  Encapsulation!! ')).toBe('encapsulation');
    expect(normalizeAnswerText('Café-Style')).toBe('cafe style');
    expect(normalizeAnswerText('C++')).toBe('c++');
    expect(normalizeAnswerText('C#')).toBe('c#');
  });
});

describe('shortAnswerPoints', () => {
  it('applies 10 / required × correct, capped at full credit', () => {
    expect(shortAnswerPoints(1, 1)).toBe(10);
    expect(shortAnswerPoints(2, 3)).toBe(6.67);
    expect(shortAnswerPoints(4, 3)).toBe(10);
    expect(shortAnswerPoints(0, 3)).toBe(0);
  });
});

describe('gradeShortAnswer', () => {
  // The candidates are already spelled out in the question text (e.g. "term for Ⓐ, Ⓑ, Ⓒ") — one
  // accepted answer per blank, matched positionally and exactly.
  const content: ShortAnswerContentData = { answers: ['TCP', 'UDP', 'ICMP'] };

  it('gives full credit when every position matches exactly (case-insensitive)', () => {
    const grade = gradeShortAnswer(content, ['tcp', 'UDP', 'icmp']);

    expect(grade.pointsAwarded).toBe(10);
    expect(grade.isCorrect).toBe(true);
    expect(grade.matchedAnswers).toEqual(['TCP', 'UDP', 'ICMP']);
    expect(grade.methods).toEqual(['exact-match']);
  });

  it('gives partial credit per matched position', () => {
    const grade = gradeShortAnswer(content, ['TCP', 'wrong', 'ICMP']);

    expect(grade.pointsAwarded).toBe(6.67);
    expect(grade.isCorrect).toBe(false);
    expect(grade.matchedAnswers).toEqual(['TCP', 'ICMP']);
  });

  it('is position-sensitive — a swapped pair does not match either blank', () => {
    const grade = gradeShortAnswer(content, ['UDP', 'TCP', 'ICMP']);

    expect(grade.matchedAnswers).toEqual(['ICMP']);
    expect(grade.pointsAwarded).toBe(shortAnswerPoints(1, 3));
  });

  it('does not fuzzy-match a near-miss — exact only', () => {
    const grade = gradeShortAnswer(content, ['TCPP', 'UDP', 'ICMP']);

    expect(grade.matchedAnswers).toEqual(['UDP', 'ICMP']);
  });

  it('scores 0 and reports no methods when nothing matches', () => {
    const grade = gradeShortAnswer(content, ['a', 'b', 'c']);

    expect(grade.pointsAwarded).toBe(0);
    expect(grade.isCorrect).toBe(false);
    expect(grade.methods).toEqual([]);
  });

  it('handles fewer submitted entries than blanks without crashing', () => {
    const grade = gradeShortAnswer(content, ['TCP']);

    expect(grade.matchedAnswers).toEqual(['TCP']);
    expect(grade.isCorrect).toBe(false);
  });

  it('reports per-blank correctness positionally, even when accepted answers repeat text', () => {
    // Blank 0 is correctly "TCP"; blank 2 wrongly repeats "TCP" where "ICMP" was expected — only
    // position 0 should come back correct, not both just because "TCP" is somewhere in
    // `matchedAnswers`.
    const repeatingContent: ShortAnswerContentData = { answers: ['TCP', 'UDP', 'ICMP'] };
    const grade = gradeShortAnswer(repeatingContent, ['TCP', 'wrong', 'TCP']);

    expect(grade.matchedByIndex).toEqual([true, false, false]);
  });

  it('is position-sensitive — a swapped pair reports no match at either index', () => {
    const grade = gradeShortAnswer(content, ['UDP', 'TCP', 'ICMP']);

    expect(grade.matchedByIndex).toEqual([false, false, true]);
  });
});

describe('fill-in-the-blank code answers (codeBlanks)', () => {
  const content: ShortAnswerContentData = {
    answers: ['<=', 'mid + 1', 'mid - 1'],
    codeBlanks: true,
  };

  it('scores full marks, ignoring whitespace', () => {
    const grade = gradeShortAnswer(content, ['<=', 'mid+1', ' mid  -  1 '], 60);
    expect(grade.pointsAwarded).toBe(60);
    expect(grade.isCorrect).toBe(true);
    expect(grade.matchedByIndex).toEqual([true, true, true]);
  });

  it('does not let symbol-only answers match each other', () => {
    const grade = gradeShortAnswer(content, ['<', 'mid + 1', 'mid - 1'], 60);
    expect(grade.matchedByIndex).toEqual([false, true, true]);
    expect(grade.pointsAwarded).toBe(40);
    expect(
      gradeShortAnswer({ answers: ['%', '+='], codeBlanks: true }, ['>', '-='], 40).pointsAwarded,
    ).toBe(0);
  });

  it('is case-sensitive and not fooled by a missing blank', () => {
    const grade = gradeShortAnswer(
      { answers: ['TAX_RATE', 'TAX_RATE'], codeBlanks: true },
      ['tax_rate'],
      60,
    );
    expect(grade.matchedByIndex).toEqual([false, false]);
    expect(grade.pointsAwarded).toBe(0);
  });
});

describe('attribute-set short answers (one entry listing members)', () => {
  const content: ShortAnswerContentData = { answers: ['Class, name, Grade'] };

  it('detects a set only for ONE entry with 2+ members', () => {
    expect(attributeSetOf(content)).toEqual(['Class', 'name', 'Grade']);
    expect(attributeSetOf({ answers: ['TCP', 'UDP', 'ICMP'] })).toBeNull();
    expect(attributeSetOf({ answers: ['Encapsulation'] })).toBeNull();
  });

  it('is order-, case- and separator-insensitive', () => {
    for (const typed of [
      ['grade', 'CLASS', 'Name'],
      ['name; class; grade'],
      ['Class, name and Grade'],
      ['Class\nname\nGrade'],
    ]) {
      const grade = gradeShortAnswer(content, typed);
      expect(grade.isCorrect).toBe(true);
      expect(grade.pointsAwarded).toBe(10);
      expect(grade.matchedByIndex).toEqual([true]);
    }
  });

  it('gives partial credit for a subset and none for extras or duplicates', () => {
    expect(gradeShortAnswer(content, ['class', 'name']).pointsAwarded).toBe(6.67);
    expect(gradeShortAnswer(content, ['class', 'name']).isCorrect).toBe(false);
    const extra = gradeShortAnswer(content, ['class', 'name', 'grade', 'age']);
    expect(extra.isCorrect).toBe(false);
    expect(extra.pointsAwarded).toBe(6.67);
    expect(gradeShortAnswer(content, ['class', 'class', 'class']).isCorrect).toBe(false);
  });

  it('leaves multi-blank answers positional', () => {
    const multi: ShortAnswerContentData = { answers: ['TCP', 'UDP'] };
    expect(gradeShortAnswer(multi, ['UDP', 'TCP']).isCorrect).toBe(false);
  });
});
