import type { ContentBankItemDetail } from '@topsprep/types';
import { describe, expect, it } from 'vitest';
import { toExamQuestionView } from './to-exam-question-view';

function detail(overrides: Partial<ContentBankItemDetail>): ContentBankItemDetail {
  return {
    id: 'q-1',
    question: 'What is encapsulation?',
    context: null,
    explanation: 'It hides state.',
    type: 'multiple-choice',
    status: 'published',
    points: 5,
    topic: { id: 't-1', code: '1.1.1', name: 'OOP' },
    moduleCode: 'M1',
    createdAt: '2026-01-01T00:00:00.000Z',
    lastUpdated: '2026-01-01T00:00:00.000Z',
    content: { type: 'multiple-choice', options: ['A', 'B'], answer: 'A' },
    editBlockedReason: null,
    allowedStatuses: [],
    statusNote: null,
    deleteBlockedReason: null,
    ...overrides,
  };
}

describe('toExamQuestionView', () => {
  it('maps multiple choice to an mcq question with its options, points and label', () => {
    expect(toExamQuestionView(detail({}))).toEqual({
      id: 'q-1',
      type: 'mcq',
      prompt: 'What is encapsulation?',
      options: ['A', 'B'],
      points: 5,
      typeLabel: 'Multiple choice',
      context: null,
    });
  });

  it('passes the context block through', () => {
    const context = { type: 'text', markdown: 'code here' } as const;
    expect(toExamQuestionView(detail({ context })).context).toEqual(context);
  });

  it('asks for one blank per accepted answer on a short answer question', () => {
    const view = toExamQuestionView(
      detail({
        type: 'short-answer',
        content: { type: 'short-answer', shortAnswer: { answers: ['TCP', 'UDP', 'ICMP'] } },
      }),
    );
    expect(view).toMatchObject({ type: 'short-answer', requiredCount: 3 });
  });

  it('leaves requiredCount off for a single answer', () => {
    const view = toExamQuestionView(
      detail({
        type: 'short-answer',
        content: { type: 'short-answer', shortAnswer: { answers: ['TCP'] } },
      }),
    );
    expect(view).not.toHaveProperty('requiredCount');
  });

  it('counts the sub-questions of a descriptive question', () => {
    const view = toExamQuestionView(
      detail({
        type: 'description',
        question: 'Stem\n\n///SUBQUESTIONS\n///(1)\nFirst?\n///(2)\nSecond?',
        content: { type: 'description', description: { modelAnswerText: 'x' } },
      }),
    );
    expect(view).toMatchObject({ type: 'short-answer', subQuestionCount: 2 });
  });

  it('has no subQuestionCount without a sub-question block', () => {
    const view = toExamQuestionView(
      detail({
        type: 'description',
        content: { type: 'description', description: { modelAnswerText: 'x' } },
      }),
    );
    expect(view).not.toHaveProperty('subQuestionCount');
  });

  it('maps a diagram practical question', () => {
    const view = toExamQuestionView(
      detail({
        type: 'critical-thinking',
        content: {
          type: 'critical-thinking',
          criticalThinking: { modelAnswerText: 'x' },
          criticalThinkingScore: 60,
          practicalKind: 'CLASS',
        },
      }),
    );
    expect(view).toMatchObject({ type: 'diagram', practicalKind: 'CLASS' });
  });

  it('maps a code practical question', () => {
    const view = toExamQuestionView(
      detail({
        type: 'critical-thinking',
        content: {
          type: 'critical-thinking',
          criticalThinking: { modelAnswerText: 'x' },
          criticalThinkingScore: 60,
          practicalKind: 'CODE',
        },
      }),
    );
    expect(view).toMatchObject({ type: 'code', practicalKind: 'CODE' });
  });

  it('treats a non-practical critical thinking question as a written answer', () => {
    const view = toExamQuestionView(
      detail({
        type: 'critical-thinking',
        content: {
          type: 'critical-thinking',
          criticalThinking: { modelAnswerText: 'x' },
          criticalThinkingScore: 60,
        },
      }),
    );
    expect(view.type).toBe('short-answer');
  });
});
