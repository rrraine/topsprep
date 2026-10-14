import { describe, expect, it } from 'vitest';
import type { IdentificationContentData } from '@topsprep/types';
import { gradeIdentification, shortAnswerPoints } from './short-answer.grader.js';
import { isFuzzyMatch, normalizeAnswerText } from './text-match.util.js';

describe('normalizeAnswerText / isFuzzyMatch', () => {
  it('folds case, accents, and punctuation but keeps C++/C#', () => {
    expect(normalizeAnswerText('  Encapsulation!! ')).toBe('encapsulation');
    expect(normalizeAnswerText('Café-Style')).toBe('cafe style');
    expect(normalizeAnswerText('C++')).toBe('c++');
    expect(normalizeAnswerText('C#')).toBe('c#');
  });

  it('tolerates a typo on a long term but never on a short one', () => {
    expect(isFuzzyMatch('encapsulaton', 'encapsulation')).toBe(true);
    expect(isFuzzyMatch('lifo', 'fifo')).toBe(false);
    expect(isFuzzyMatch('get', 'set')).toBe(false);
    expect(isFuzzyMatch('inheritance', 'instance')).toBe(false);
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

describe('gradeIdentification', () => {
  // Spec example B: "Give three OOP principles" — any 3 of 4 earn full credit.
  const oop: IdentificationContentData = {
    subtype: 'IDENTIFICATION',
    requiredCount: 3,
    answers: [
      { id: 1, text: 'encapsulation', aliases: ['information hiding', 'data hiding'] },
      { id: 2, text: 'polymorphism', aliases: ['type flexibility', 'method overriding'] },
      { id: 3, text: 'abstraction', aliases: ['simplification', 'interface hiding'] },
      { id: 4, text: 'inheritance', aliases: ['hierarchical reuse', 'extension'] },
    ],
  };

  it('gives full credit for any three of the four, via exact and alias matches', () => {
    const grade = gradeIdentification(oop, ['Inheritance', 'data hiding', 'Polymorphism']);

    expect(grade.pointsAwarded).toBe(10);
    expect(grade.isCorrect).toBe(true);
    expect(grade.matchedAnswers).toEqual(['encapsulation', 'polymorphism', 'inheritance']);
    expect(grade.methods).toEqual(expect.arrayContaining(['exact-match', 'alias-match']));
  });

  it('accepts a typo through fuzzy matching', () => {
    const grade = gradeIdentification(oop, ['encapsulaton', 'abstraction', 'inheritence']);

    expect(grade.isCorrect).toBe(true);
    expect(grade.methods).toContain('fuzzy-match');
  });

  it('gives partial credit per hit', () => {
    const grade = gradeIdentification(oop, ['encapsulation', 'recursion', '']);

    expect(grade.pointsAwarded).toBe(3.33);
    expect(grade.isCorrect).toBe(false);
  });

  it('never counts one entry or one model answer twice', () => {
    const grade = gradeIdentification(oop, ['encapsulation', 'encapsulation', 'data hiding']);

    expect(grade.matchedAnswers).toEqual(['encapsulation']);
  });

  it('only grades the first requiredCount entries, so listing everything earns nothing extra', () => {
    const grade = gradeIdentification(oop, [
      'recursion',
      'iteration',
      'compilation',
      'encapsulation',
      'polymorphism',
      'abstraction',
    ]);

    expect(grade.pointsAwarded).toBe(0);
  });

  it("doesn't let a fuzzy near-miss steal an entry that exactly matches another answer", () => {
    const content: IdentificationContentData = {
      subtype: 'IDENTIFICATION',
      requiredCount: 2,
      answers: [
        { id: 1, text: 'abstracted', aliases: [] },
        { id: 2, text: 'abstraction', aliases: [] },
      ],
    };

    const grade = gradeIdentification(content, ['abstraction', 'abstracted']);

    expect(grade.matchedAnswers).toEqual(['abstracted', 'abstraction']);
    expect(grade.methods).toEqual(['exact-match']);
  });
});
