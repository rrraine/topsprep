import { InternalServerErrorException, BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import {
  isFreeTextResponseValid,
  maxPointsFor,
  parsePracticeItemAnswer,
  readGradableContent,
  resolveMcqAnswerText,
  toAnswerReveal,
  toStudentItemContent,
  validFreeTextPartCount,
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
      row({ type: 'DESCRIPTIVE', modelAnswer: { modelText: ['m'] } }),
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
        mcqOption: { options: ['Stack', 'Queue'], correctAnswer: ['Queue'] },
      }),
    );
    expect(toStudentItemContent(content)).toEqual({
      type: 'multiple-choice',
      options: ['Stack', 'Queue'],
    });
  });

  it('strips the Short Answer accepted answers, keeping only the count', () => {
    const content = readGradableContent(
      row({
        type: 'SHORT_ANSWER',
        mcqOption: { options: [], correctAnswer: ['TCP', 'UDP', 'ICMP'] },
      }),
    );
    expect(leaks(content, ['TCP', 'UDP', 'ICMP'])).toEqual([]);
    expect(toStudentItemContent(content)).toEqual({ type: 'short-answer', requiredCount: 3 });
  });

  it('strips the Description model answer, keeping only the word cap', () => {
    const content = readGradableContent(
      row({ type: 'DESCRIPTIVE', modelAnswer: { modelText: ['SECRET MODEL ANSWER'] } }),
    );
    expect(leaks(content, ['SECRET MODEL ANSWER'])).toEqual([]);
  });

  it('shows the admin-set score for Critical Thinking without the model answer', () => {
    const content = readGradableContent(
      row({
        type: 'CRITICAL_THINKING',
        criticalThinkingScore: 80,
        modelAnswer: { modelText: ['SECRET MODEL ANSWER'] },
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
          row({ type: 'MULTIPLE_CHOICE', mcqOption: { options: ['x'], correctAnswer: ['x'] } }),
        ),
      ),
    ).toBe(5);
  });

  it('uses the admin-set criticalThinkingScore for Critical Thinking', () => {
    const content = readGradableContent(
      row({
        type: 'CRITICAL_THINKING',
        criticalThinkingScore: 60,
        modelAnswer: { modelText: ['m'] },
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
          modelAnswer: { modelText: ['m'] },
        }),
      ),
    ).toThrow(InternalServerErrorException);
  });
});

describe('toAnswerReveal', () => {
  it('reveals the accepted Short Answer answers after answering', () => {
    const content = readGradableContent(
      row({
        type: 'SHORT_ANSWER',
        mcqOption: { options: [], correctAnswer: ['encapsulation'] },
      }),
    );
    expect(toAnswerReveal(content).acceptedAnswers).toEqual(['encapsulation']);
  });

  it('reveals the stored model answer for Description', () => {
    const content = readGradableContent(
      row({ type: 'DESCRIPTIVE', modelAnswer: { modelText: ['Book has many Loans'] } }),
    );
    expect(toAnswerReveal(content).modelAnswer).toBe('Book has many Loans');
  });
});

describe('parsePracticeItemAnswer', () => {
  const mcq = readGradableContent(
    row({ type: 'MULTIPLE_CHOICE', mcqOption: { options: ['x'], correctAnswer: ['x'] } }),
  );
  const shortAnswer = readGradableContent(
    row({ type: 'SHORT_ANSWER', mcqOption: { options: [], correctAnswer: ['one'] } }),
  );

  it('accepts a well-formed answer for the item', () => {
    expect(
      parsePracticeItemAnswer(mcq, { type: 'multiple-choice', selectedOptionId: 'x' }),
    ).toEqual({
      type: 'multiple-choice',
      selectedOptionId: 'x',
    });
  });

  it.each([
    ['a different item type', mcq, { type: 'description', text: 'essay' }],
    ['a missing option id', mcq, { type: 'multiple-choice' }],
    [
      'more entries than blanks for a 1-blank item',
      shortAnswer,
      { type: 'short-answer', answers: ['a', 'b'] },
    ],
  ])('rejects %s', (_label, content, raw) => {
    expect(() => parsePracticeItemAnswer(content, raw)).toThrow(BadRequestException);
  });
});

describe('resolveMcqAnswerText', () => {
  const options = ['Command', 'Facade', 'Observer'];
  it('maps a letter key to the option at that position', () => {
    expect(resolveMcqAnswerText(options, 'B')).toBe('Facade');
    expect(resolveMcqAnswerText(options, 'c')).toBe('Observer');
  });
  it('keeps a key that is already option text', () => {
    expect(resolveMcqAnswerText(options, 'Facade')).toBe('Facade');
  });
  it('leaves an out-of-range letter unchanged', () => {
    expect(resolveMcqAnswerText(options, 'F')).toBe('F');
  });
});

describe('sub-questions', () => {
  const row = (modelText: string[]): QuestionContentRow => ({
    type: 'DESCRIPTIVE',
    criticalThinkingScore: null,
    mcqOption: null,
    modelAnswer: { modelText },
  });
  it('treats several model answers as sub-questions, labelled for grading', () => {
    const content = readGradableContent(row(['first', 'second']));
    expect(content).toEqual({
      type: 'description',
      data: {
        modelAnswerText: 'Question 1: first\n\nQuestion 2: second',
        subQuestionCount: 2,
        modelAnswerParts: ['first', 'second'],
      },
    });
    expect(toStudentItemContent(content)).toMatchObject({
      type: 'description',
      subQuestionCount: 2,
    });
  });
  it('leaves a single model answer as one part', () => {
    const content = readGradableContent(row(['only']));
    expect(toStudentItemContent(content)).not.toHaveProperty('subQuestionCount');
  });

  it('treats several model answers as sub-questions for Critical Thinking too', () => {
    const ctRow: QuestionContentRow = {
      type: 'CRITICAL_THINKING',
      criticalThinkingScore: 60,
      mcqOption: null,
      modelAnswer: { modelText: ['first', 'second'] },
    };
    const content = readGradableContent(ctRow);
    expect(content).toEqual({
      type: 'critical-thinking',
      data: {
        modelAnswerText: 'Question 1: first\n\nQuestion 2: second',
        subQuestionCount: 2,
        modelAnswerParts: ['first', 'second'],
      },
      score: 60,
    });
    expect(toStudentItemContent(content)).toMatchObject({
      type: 'critical-thinking',
      subQuestionCount: 2,
    });
  });

  it('leaves a single Critical Thinking model answer as one part', () => {
    const ctRow: QuestionContentRow = {
      type: 'CRITICAL_THINKING',
      criticalThinkingScore: 60,
      mcqOption: null,
      modelAnswer: { modelText: ['only'] },
    };
    const content = readGradableContent(ctRow);
    expect(toStudentItemContent(content)).not.toHaveProperty('subQuestionCount');
  });
});

describe('isFreeTextResponseValid', () => {
  const descriptive = (modelText: string[]) =>
    readGradableContent({
      type: 'DESCRIPTIVE',
      criticalThinkingScore: null,
      mcqOption: null,
      modelAnswer: { modelText },
    });

  it('is always valid for item types other than Description/Critical Thinking', () => {
    const mcq = readGradableContent(
      row({ type: 'MULTIPLE_CHOICE', mcqOption: { options: ['x'], correctAnswer: ['x'] } }),
    );
    expect(isFreeTextResponseValid(mcq, { type: 'multiple-choice', selectedOptionId: 'x' })).toBe(
      true,
    );
  });

  it('rejects a Description answer under the word/char floor', () => {
    const content = descriptive(['model']);
    expect(isFreeTextResponseValid(content, { type: 'description', text: 'too short' })).toBe(
      false,
    );
  });

  it('accepts a Description answer that clears the floor', () => {
    const content = descriptive(['model']);
    expect(
      isFreeTextResponseValid(content, {
        type: 'description',
        text: 'A long enough answer to clear the floor',
      }),
    ).toBe(true);
  });

  it('rejects a multi-part answer when one subquestion is left blank', () => {
    const content = descriptive(['first', 'second']);
    expect(
      isFreeTextResponseValid(content, {
        type: 'description',
        text: 'Question 1:\nA long enough answer for the first part\n\nQuestion 2:\n',
      }),
    ).toBe(false);
  });
});

describe('validFreeTextPartCount', () => {
  const descriptive = (modelText: string[]) =>
    readGradableContent({
      type: 'DESCRIPTIVE',
      criticalThinkingScore: null,
      mcqOption: null,
      modelAnswer: { modelText },
    });

  it('is always 0 for item types other than Description/Critical Thinking', () => {
    const mcq = readGradableContent(
      row({ type: 'MULTIPLE_CHOICE', mcqOption: { options: ['x'], correctAnswer: ['x'] } }),
    );
    expect(validFreeTextPartCount(mcq, { type: 'multiple-choice', selectedOptionId: 'x' })).toBe(0);
  });

  it('is 0 for a single-part answer under the floor, 1 once it clears it', () => {
    const content = descriptive(['model']);
    expect(validFreeTextPartCount(content, { type: 'description', text: 'too short' })).toBe(0);
    expect(
      validFreeTextPartCount(content, {
        type: 'description',
        text: 'A long enough answer to clear the floor',
      }),
    ).toBe(1);
  });

  it('counts only the subquestions that clear the floor, not the ones left blank', () => {
    const content = descriptive(['first', 'second', 'third']);
    expect(
      validFreeTextPartCount(content, {
        type: 'description',
        text:
          'Question 1:\nA long enough answer for the first part\n\n' +
          'Question 2:\n\n' +
          'Question 3:\nA long enough answer for the third part',
      }),
    ).toBe(2);
  });
});
