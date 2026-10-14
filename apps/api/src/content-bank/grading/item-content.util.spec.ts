import { InternalServerErrorException, BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import {
  maxPointsFor,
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

const umlContent = {
  subtype: 'UML_DIAGRAM',
  scenario: 'A library system',
  referenceDiagram: {
    format: 'mermaid',
    fileName: 'library.mmd',
    content: 'flowchart LR\n  Book["SECRET DIAGRAM"] --> Loan',
  },
  totalScore: 60,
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

  it('strips the model answer and level wording from Case Analysis items', () => {
    const content = readGradableContent('PERFORMANCE', {
      subtype: 'CASE_ANALYSIS',
      scenario: 'A late project',
      modelAnswer: 'SECRET MODEL',
      rubric,
    });
    expect(leaks(content, ['SECRET MODEL', 'All present'])).toEqual([]);
    expect(toStudentItemContent(content)).toMatchObject({
      rubric: [{ id: 'elements', label: 'Elements', points: 40 }],
    });
  });

  it('never sends the UML reference diagram, and resolves the static rubric to totalScore', () => {
    const content = readGradableContent('PERFORMANCE', umlContent);
    expect(leaks(content, ['SECRET DIAGRAM', 'Uses the correct symbols'])).toEqual([]);
    // DIAGRAMMING weights 20/30/30/15/5 of 60 → 12/18/18/9/3 (TOPCIT Rubric.md weight table).
    expect(toStudentItemContent(content)).toMatchObject({
      subtype: 'UML_DIAGRAM',
      scenario: 'A library system',
      rubric: [
        { id: 'notation-syntax', points: 12 },
        { id: 'elements', points: 18 },
        { id: 'relationships-constraints', points: 18 },
        { id: 'requirement-coverage', points: 9 },
        { id: 'layout-readability', points: 3 },
      ],
    });
  });
});

describe('maxPointsFor', () => {
  it('uses the admin-set totalScore for UML/Diagram', () => {
    expect(maxPointsFor(readGradableContent('PERFORMANCE', umlContent))).toBe(60);
  });

  it('rejects a stored UML item with no reference diagram as malformed', () => {
    // The old UML shape (modelAnswer + per-item rubric), from before reference diagrams existed.
    const legacy = { subtype: 'UML_DIAGRAM', scenario: null, modelAnswer: 'm', rubric };
    expect(() => readGradableContent('PERFORMANCE', legacy)).toThrow(InternalServerErrorException);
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

  it('reveals the explanation, not the reference diagram, as the UML model answer', () => {
    const content = readGradableContent('PERFORMANCE', umlContent);
    expect(toAnswerReveal(content, 'Book has many Loans').modelAnswer).toBe('Book has many Loans');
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
  const diagram = readGradableContent('PERFORMANCE', umlContent);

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
