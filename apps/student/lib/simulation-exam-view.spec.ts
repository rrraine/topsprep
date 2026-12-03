import {
  encodeSubAnswers,
  type StudentItemContent,
  type StudentPracticeItem,
} from '@topsprep/types';
import { describe, expect, it } from 'vitest';
import {
  answeredIndexSet,
  canSubmitDraft,
  flaggedIndexSet,
  simulationStatusLabel,
  toExamQuestionView,
  toSidebarQuestion,
} from './simulation-exam-view';

function item(content: StudentItemContent, maxPoints = 20): StudentPracticeItem {
  return {
    id: 'i1',
    topicId: 't1',
    topicName: 'Topic',
    domainCode: 'M3',
    domainName: 'Systems',
    question: 'Explain it',
    context: null,
    maxPoints,
    content,
  };
}

const LONG_ENOUGH = 'This answer has more than five words in it.';

describe('toExamQuestionView', () => {
  it('maps an MCQ with its options and paper points', () => {
    expect(toExamQuestionView(item({ type: 'multiple-choice', options: ['A', 'B'] }, 5))).toEqual({
      id: 'i1',
      type: 'mcq',
      prompt: 'Explain it',
      options: ['A', 'B'],
      points: 5,
      typeLabel: 'Multiple choice',
      context: null,
    });
  });

  it('maps a multi-part Descriptive onto the free-text input with its part count', () => {
    const view = toExamQuestionView(
      item({ type: 'description', maxWords: 200, subQuestionCount: 2 }, 30),
    );
    expect(view).toMatchObject({
      type: 'short-answer',
      typeLabel: 'Descriptive',
      subQuestionCount: 2,
      points: 30,
    });
  });

  it('keeps several blanks for a Short Answer and nothing extra for a single one', () => {
    expect(toExamQuestionView(item({ type: 'short-answer', requiredCount: 3 }))).toMatchObject({
      type: 'short-answer',
      requiredCount: 3,
      typeLabel: 'Short answer',
    });
    expect(toExamQuestionView(item({ type: 'short-answer', requiredCount: 1 }))).not.toHaveProperty(
      'requiredCount',
    );
  });

  it('maps a diagram item with its kind', () => {
    expect(
      toExamQuestionView(item({ type: 'diagram', practicalKind: 'CLASS', totalScore: 40 }, 40)),
    ).toMatchObject({ type: 'diagram', practicalKind: 'CLASS', typeLabel: 'Diagram design' });
  });
});

describe('toSidebarQuestion', () => {
  it('carries the type label and paper points, with no subject', () => {
    expect(
      toSidebarQuestion(item({ type: 'critical-thinking', maxWords: 200, totalScore: 60 }, 60)),
    ).toEqual({ id: 'i1', typeLabel: 'Critical thinking', points: 60 });
  });
});

describe('answeredIndexSet / flaggedIndexSet', () => {
  it('collects graded and saved slots, and flagged ones', () => {
    const slots = [
      { result: null, flagged: false },
      { result: {}, flagged: true },
      { result: null, saved: true, flagged: false },
    ];
    expect([...answeredIndexSet(slots)]).toEqual([1, 2]);
    expect([...flaggedIndexSet(slots)]).toEqual([1]);
  });
});

describe('canSubmitDraft', () => {
  it('needs every Short Answer blank filled', () => {
    const shortAnswer = item({ type: 'short-answer', requiredCount: 2 });
    expect(canSubmitDraft(shortAnswer, 'TCP\n')).toBe(false);
    expect(canSubmitDraft(shortAnswer, 'TCP\nUDP')).toBe(true);
    expect(canSubmitDraft(item({ type: 'short-answer', requiredCount: 1 }), '  ')).toBe(false);
  });

  it('needs every part of a multi-part answer to meet the length floor', () => {
    const multiPart = item({ type: 'description', maxWords: 200, subQuestionCount: 2 });
    expect(canSubmitDraft(multiPart, encodeSubAnswers([LONG_ENOUGH, 'too short']))).toBe(false);
    expect(canSubmitDraft(multiPart, encodeSubAnswers([LONG_ENOUGH, LONG_ENOUGH]))).toBe(true);
  });

  it('needs something drawn or written for a practical item', () => {
    const diagram = item({ type: 'diagram', practicalKind: 'ERD', totalScore: 40 });
    expect(canSubmitDraft(diagram, '')).toBe(false);
    expect(canSubmitDraft(diagram, '<mxGraphModel/>')).toBe(true);
  });
});

describe('simulationStatusLabel', () => {
  it('reads nothing unanswered, defers while saving, then Checked or Answer saved', () => {
    expect(simulationStatusLabel({ result: null, pending: false })).toBe('');
    expect(simulationStatusLabel({ result: null, pending: true })).toBeUndefined();
    expect(simulationStatusLabel({ result: {}, pending: false })).toBe('Checked');
    expect(simulationStatusLabel({ result: null, saved: true, pending: false })).toBe(
      'Answer saved',
    );
  });
});
