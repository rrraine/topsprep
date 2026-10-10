import { InternalServerErrorException, BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import {
  parsePracticeItemAnswer,
  readGradableContent,
  toAnswerReveal,
  toStudentItemContent,
  type GradableContent,
} from './item-content.util.js';

const rubric = {
  gradingLevel: 'standard',
  maxPoints: 40,
  criteria: [
    {
      id: 'elements',
      label: 'Elements',
      points: 40,
      excellent: 'All present',
      satisfactory: '',
      unsatisfactory: '',
      poor: '',
      incorrect: '',
    },
  ],
};

const testCases = Array.from({ length: 25 }, (_, index) => ({
  stdin: String(index),
  expectedOutput: String(index * 2),
}));

describe('readGradableContent', () => {
  it('narrows a row by its ItemType', () => {
    const content = readGradableContent('PERFORMANCE', {
      subtype: 'CODING',
      scenario: null,
      testCases,
      totalScore: 60,
    });
    expect(content.type).toBe('performance');
  });

  it('fails as a server error (not a 400) on malformed stored content', () => {
    expect(() => readGradableContent('MCQ', { options: 'nope' })).toThrow(
      InternalServerErrorException,
    );
  });
});

describe('toStudentItemContent', () => {
  // The whole point of this projection: no answer key may survive it.
  const leaks = (content: GradableContent, secrets: string[]): string[] => {
    const serialized = JSON.stringify(toStudentItemContent(content));
    return secrets.filter((secret) => serialized.includes(secret));
  };

  it('strips the MCQ answer', () => {
    const content = readGradableContent('MCQ', {
      options: [
        { id: 'A', text: 'Stack' },
        { id: 'B', text: 'Queue' },
      ],
      answer: 'B',
    });
    expect(toStudentItemContent(content)).toEqual({
      type: 'multiple-choice',
      options: [
        { id: 'A', text: 'Stack' },
        { id: 'B', text: 'Queue' },
      ],
    });
  });

  it('strips Identification answers and aliases', () => {
    const content = readGradableContent('SHORT_ANSWER', {
      subtype: 'IDENTIFICATION',
      requiredCount: 1,
      answers: [{ id: 1, text: 'encapsulation', aliases: ['data hiding'] }],
    });
    expect(leaks(content, ['encapsulation', 'data hiding'])).toEqual([]);
  });

  it('strips the Written reference answer and concepts', () => {
    const content = readGradableContent('SHORT_ANSWER', {
      subtype: 'WRITTEN',
      referenceAnswer: 'SECRET REFERENCE',
      requiredCount: 1,
      aliasMap: {},
      neutral: [],
      concepts: [{ id: 1, label: 'SECRET CONCEPT', type: 'pair', terms: ['a', 'b'] }],
      reasons: [],
      misconceptions: [],
    });
    expect(leaks(content, ['SECRET REFERENCE', 'SECRET CONCEPT'])).toEqual([]);
  });

  it('shows only the sample Coding test cases', () => {
    const content = readGradableContent('PERFORMANCE', {
      subtype: 'CODING',
      scenario: null,
      testCases,
      totalScore: 60,
    });
    const view = toStudentItemContent(content);
    expect(view).toMatchObject({ subtype: 'CODING' });
    expect((view as { sampleTestCases: unknown[] }).sampleTestCases).toHaveLength(3);
  });

  it('strips the model answer and level wording from rubric performance items', () => {
    const content = readGradableContent('PERFORMANCE', {
      subtype: 'UML_DIAGRAM',
      scenario: 'A library system',
      modelAnswer: 'SECRET MODEL',
      rubric,
    });
    expect(leaks(content, ['SECRET MODEL', 'All present'])).toEqual([]);
    expect(toStudentItemContent(content)).toMatchObject({
      rubric: [{ id: 'elements', label: 'Elements', points: 40 }],
    });
  });
});

describe('toAnswerReveal', () => {
  it('reveals Identification answers with their aliases after answering', () => {
    const content = readGradableContent('SHORT_ANSWER', {
      subtype: 'IDENTIFICATION',
      requiredCount: 1,
      answers: [{ id: 1, text: 'encapsulation', aliases: ['data hiding'] }],
    });
    expect(toAnswerReveal(content, '').acceptedAnswers).toEqual(['encapsulation (data hiding)']);
  });

  it('never reveals hidden Coding test cases', () => {
    const content = readGradableContent('PERFORMANCE', {
      subtype: 'CODING',
      scenario: null,
      testCases,
      totalScore: 60,
    });
    expect(toAnswerReveal(content, 'notes')).toEqual({
      correctOptionId: null,
      acceptedAnswers: [],
      modelAnswer: null,
    });
  });
});

describe('parsePracticeItemAnswer', () => {
  const mcq = readGradableContent('MCQ', { options: [{ id: 'A', text: 'x' }], answer: 'A' });
  const written = readGradableContent('SHORT_ANSWER', {
    subtype: 'WRITTEN',
    referenceAnswer: '',
    requiredCount: 1,
    aliasMap: {},
    neutral: [],
    concepts: [{ id: 1, label: 'c', type: 'pair', terms: ['a', 'b'] }],
    reasons: [],
    misconceptions: [],
  });
  const diagram = readGradableContent('PERFORMANCE', {
    subtype: 'UML_DIAGRAM',
    scenario: null,
    modelAnswer: 'm',
    rubric,
  });

  it('accepts a well-formed answer for the item', () => {
    expect(
      parsePracticeItemAnswer(mcq, { type: 'multiple-choice', selectedOptionId: 'A' }),
    ).toEqual({
      type: 'multiple-choice',
      selectedOptionId: 'A',
    });
  });

  it.each([
    ['a different item type', mcq, { type: 'description', text: 'essay' }],
    ['a missing option id', mcq, { type: 'multiple-choice' }],
    ['two entries for a Written item', written, { type: 'short-answer', answers: ['a', 'b'] }],
    ['the wrong Performance subtype', diagram, { type: 'performance', subtype: 'CODING' }],
    [
      'an oversized diagram',
      diagram,
      { type: 'performance', subtype: 'UML_DIAGRAM', diagramXml: 'x'.repeat(90_001) },
    ],
  ])('rejects %s', (_label, content, raw) => {
    expect(() => parsePracticeItemAnswer(content, raw)).toThrow(BadRequestException);
  });
});
