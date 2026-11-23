import type {
  PracticeResponseResult,
  StudentItemContent,
  StudentPracticeItem,
} from '@topsprep/types';
import { describe, expect, it, vi } from 'vitest';

// The module reads required env vars at import time; the pure helpers under test don't need them.
vi.mock('./env', () => ({ API_BASE_URL: 'http://localhost' }));

import {
  applyGradedResult,
  toFreeTextAnswer,
  toPracticalResult,
  toPracticalLanguage,
  toPracticeQuestion,
} from './practice-routing-api.js';

function item(content: StudentItemContent): StudentPracticeItem {
  return {
    id: 'i1',
    topicId: 't1',
    topicName: 'Topic',
    domainCode: 'M1',
    domainName: 'M1 Software Development',
    question: 'Draw it',
    context: null,
    maxPoints: 10,
    content,
  };
}

function result(reveal: Partial<PracticeResponseResult['reveal']>): PracticeResponseResult {
  return {
    grading: {
      status: 'graded',
      pointsAwarded: 5,
      maxPoints: 10,
      isCorrect: false,
      methods: ['rubric'],
      rubric: [],
      matchedAnswers: [],
      matchedByIndex: [],
    },
    reveal: {
      correctOptionId: null,
      acceptedAnswers: [],
      modelAnswer: null,
      modelDiagramXml: null,
      ...reveal,
    },
    explanation: 'Because.',
    mastery: null,
  } as unknown as PracticeResponseResult;
}

const diagramItem = item({ type: 'diagram', practicalKind: 'CLASS', totalScore: 10 });
const codeItem = item({ type: 'code', practicalKind: 'CODE', totalScore: 10 });

describe('toPracticeQuestion (practical items)', () => {
  it('maps diagram content', () => {
    expect(toPracticeQuestion(diagramItem)).toMatchObject({
      type: 'diagram',
      prompt: 'Draw it',
      practicalKind: 'CLASS',
      modelAnswer: '',
      modelDiagramXml: '',
      explanation: '',
    });
  });
  it('maps code content', () => {
    const q = toPracticeQuestion(codeItem);
    expect(q).toMatchObject({
      type: 'code',
      prompt: 'Draw it',
      practicalKind: 'CODE',
      modelAnswer: '',
      explanation: '',
    });
    expect('keyPoints' in q).toBe(false);
  });
});

describe('toFreeTextAnswer (practical items)', () => {
  it('builds a diagram answer', () => {
    expect(toFreeTextAnswer(diagramItem, '<mxfile/>')).toEqual({
      type: 'diagram',
      xml: '<mxfile/>',
    });
  });
  it('builds a code answer, defaulting to python', () => {
    expect(toFreeTextAnswer(codeItem, 'print(1)')).toEqual({
      type: 'code',
      code: 'print(1)',
      language: 'python',
    });
    expect(toFreeTextAnswer(codeItem, 'x', 'java')).toEqual({
      type: 'code',
      code: 'x',
      language: 'java',
    });
  });
});

describe('applyGradedResult (practical items)', () => {
  it('fills the diagram model fields from the reveal', () => {
    const q = applyGradedResult(
      toPracticeQuestion(diagramItem),
      result({ modelAnswer: 'Model text', modelDiagramXml: '<mxfile>m</mxfile>' }),
    );
    expect(q).toMatchObject({
      type: 'diagram',
      modelAnswer: 'Model text',
      modelDiagramXml: '<mxfile>m</mxfile>',
      explanation: 'Because.',
    });
  });
  it('fills the code model answer from the reveal', () => {
    const q = applyGradedResult(toPracticeQuestion(codeItem), result({ modelAnswer: 'print(2)' }));
    expect(q).toMatchObject({ type: 'code', modelAnswer: 'print(2)', explanation: 'Because.' });
  });
});

describe('toPracticalResult', () => {
  it('maps a graded result to score and feedback', () => {
    const graded = result({});
    graded.grading.feedback = 'Add the missing association.';
    expect(toPracticalResult(graded)).toEqual({
      pointsAwarded: 5,
      maxPoints: 10,
      feedback: 'Add the missing association.',
    });
  });
  it('reports no score and no feedback when grading failed', () => {
    const failed = result({});
    failed.grading.status = 'ungraded';
    failed.grading.pointsAwarded = null;
    failed.grading.feedback = 'ignored';
    expect(toPracticalResult(failed)).toEqual({
      pointsAwarded: null,
      maxPoints: 10,
      feedback: null,
    });
  });
});

describe('toPracticalLanguage', () => {
  it('keeps a supported language', () => {
    expect(toPracticalLanguage('java')).toBe('java');
  });
  it('falls back to python for unknown or missing values', () => {
    expect(toPracticalLanguage('cobol')).toBe('python');
    expect(toPracticalLanguage(undefined)).toBe('python');
  });
});
