import { InternalServerErrorException, BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import {
  maxPointsFor,
  parsePracticeItemAnswer,
  readGradableContent,
  toAnswerReveal,
  toStudentItemContent,
  type GradableContent,
  type QuestionContentRow,
} from './item-content.util.js';

const row = (overrides: Partial<QuestionContentRow>): QuestionContentRow => ({
  type: 'MULTIPLE_CHOICE',
  criticalThinkingScore: null,
  mcqOption: null,
  modelAnswer: null,
  ...overrides,
});

describe('readGradableContent', () => {
  it('narrows a row by its QuestionType', () => {
    const content = readGradableContent(
      row({
        type: 'DESCRIPTIVE',
        modelAnswer: { modelText: { leniencyLevel: 'standard', modelAnswerText: 'm' } },
      }),
    );
    expect(content.type).toBe('description');
  });

  it('fails as a server error (not a 400) on malformed stored content', () => {
    expect(() => readGradableContent(row({ type: 'MULTIPLE_CHOICE', mcqOption: null }))).toThrow(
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
    const content = readGradableContent(
      row({
        type: 'MULTIPLE_CHOICE',
        mcqOption: {
          options: [
            { id: 'A', text: 'Stack' },
            { id: 'B', text: 'Queue' },
          ],
          correctAnswer: 'B',
        },
      }),
    );
    expect(toStudentItemContent(content)).toEqual({
      type: 'multiple-choice',
      options: [
        { id: 'A', text: 'Stack' },
        { id: 'B', text: 'Queue' },
      ],
    });
  });

  it('strips Identification answers and aliases', () => {
    const content = readGradableContent(
      row({
        type: 'SHORT_ANSWER',
        modelAnswer: {
          modelText: {
            subtype: 'IDENTIFICATION',
            requiredCount: 1,
            answers: [{ id: 1, text: 'encapsulation', aliases: ['data hiding'] }],
          },
        },
      }),
    );
    expect(leaks(content, ['encapsulation', 'data hiding'])).toEqual([]);
  });

  it('strips the Written model answer text', () => {
    const content = readGradableContent(
      row({
        type: 'SHORT_ANSWER',
        modelAnswer: {
          modelText: { subtype: 'WRITTEN', modelAnswerText: 'SECRET REFERENCE' },
        },
      }),
    );
    expect(leaks(content, ['SECRET REFERENCE'])).toEqual([]);
  });

  it('strips the Description model answer, keeping only the word cap', () => {
    const content = readGradableContent(
      row({
        type: 'DESCRIPTIVE',
        modelAnswer: {
          modelText: { leniencyLevel: 'standard', modelAnswerText: 'SECRET MODEL ANSWER' },
        },
      }),
    );
    expect(leaks(content, ['SECRET MODEL ANSWER'])).toEqual([]);
  });

  it('shows the admin-set score for Critical Thinking without the model answer', () => {
    const content = readGradableContent(
      row({
        type: 'CRITICAL_THINKING',
        criticalThinkingScore: 80,
        modelAnswer: {
          modelText: { leniencyLevel: 'standard', modelAnswerText: 'SECRET MODEL ANSWER' },
        },
      }),
    );
    expect(leaks(content, ['SECRET MODEL ANSWER'])).toEqual([]);
    expect(toStudentItemContent(content)).toMatchObject({
      type: 'critical-thinking',
      totalScore: 80,
    });
  });
});

describe('maxPointsFor', () => {
  it('uses the fixed per-type amount for MCQ/short-answer/description', () => {
    expect(
      maxPointsFor(
        readGradableContent(
          row({ type: 'MULTIPLE_CHOICE', mcqOption: { options: [], correctAnswer: 'A' } }),
        ),
      ),
    ).toBe(5);
  });

  it('uses the admin-set criticalThinkingScore for Critical Thinking', () => {
    const content = readGradableContent(
      row({
        type: 'CRITICAL_THINKING',
        criticalThinkingScore: 60,
        modelAnswer: { modelText: { leniencyLevel: 'standard', modelAnswerText: 'm' } },
      }),
    );
    expect(maxPointsFor(content)).toBe(60);
  });

  it('rejects Critical Thinking with no stored score as malformed', () => {
    expect(() =>
      readGradableContent(
        row({
          type: 'CRITICAL_THINKING',
          criticalThinkingScore: null,
          modelAnswer: { modelText: { leniencyLevel: 'standard', modelAnswerText: 'm' } },
        }),
      ),
    ).toThrow(InternalServerErrorException);
  });
});

describe('toAnswerReveal', () => {
  it('reveals Identification answers with their aliases after answering', () => {
    const content = readGradableContent(
      row({
        type: 'SHORT_ANSWER',
        modelAnswer: {
          modelText: {
            subtype: 'IDENTIFICATION',
            requiredCount: 1,
            answers: [{ id: 1, text: 'encapsulation', aliases: ['data hiding'] }],
          },
        },
      }),
    );
    expect(toAnswerReveal(content).acceptedAnswers).toEqual(['encapsulation (data hiding)']);
  });

  it('reveals the stored model answer for Description', () => {
    const content = readGradableContent(
      row({
        type: 'DESCRIPTIVE',
        modelAnswer: {
          modelText: { leniencyLevel: 'standard', modelAnswerText: 'Book has many Loans' },
        },
      }),
    );
    expect(toAnswerReveal(content).modelAnswer).toBe('Book has many Loans');
  });
});

describe('parsePracticeItemAnswer', () => {
  const mcq = readGradableContent(
    row({
      type: 'MULTIPLE_CHOICE',
      mcqOption: { options: [{ id: 'A', text: 'x' }], correctAnswer: 'A' },
    }),
  );
  const written = readGradableContent(
    row({
      type: 'SHORT_ANSWER',
      modelAnswer: { modelText: { subtype: 'WRITTEN', modelAnswerText: 'm' } },
    }),
  );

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
  ])('rejects %s', (_label, content, raw) => {
    expect(() => parsePracticeItemAnswer(content, raw)).toThrow(BadRequestException);
  });
});
