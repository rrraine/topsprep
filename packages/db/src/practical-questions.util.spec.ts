import { describe, expect, it } from 'vitest';
import { findPracticalCandidates, parsePracticalQuestionFile } from './practical-questions.util.js';

const TOPIC = '0190aaaa-bbbb-7ccc-8ddd-eeeeeeeeeeee';

describe('parsePracticalQuestionFile', () => {
  it('parses a valid file', () => {
    const result = parsePracticalQuestionFile([
      {
        question: 'Draw a class diagram for a library.',
        practicalKind: 'CLASS',
        modelDiagramXml: '<mxGraphModel/>',
        topicId: TOPIC,
        criticalThinkingScore: 60,
      },
      {
        question: 'Write a function that reverses a string. See [Context].',
        practicalKind: 'CODE',
        modelCode: 'def rev(s): return s[::-1]',
        topicId: TOPIC,
        criticalThinkingScore: 40,
        context: 'Python 3',
      },
    ]);
    expect(result).toHaveLength(2);
    expect(result[1]?.modelCode).toContain('def rev');
  });

  it('rejects a diagram entry without modelDiagramXml, naming the entry', () => {
    expect(() =>
      parsePracticalQuestionFile([
        {
          question: 'Q1',
          practicalKind: 'CODE',
          modelCode: 'x',
          topicId: TOPIC,
          criticalThinkingScore: 40,
        },
        { question: 'Q2', practicalKind: 'ERD', topicId: TOPIC, criticalThinkingScore: 40 },
      ]),
    ).toThrow(/entry 2/);
  });

  it('rejects CODE without modelCode', () => {
    expect(() =>
      parsePracticalQuestionFile([
        { question: 'Q', practicalKind: 'CODE', topicId: TOPIC, criticalThinkingScore: 40 },
      ]),
    ).toThrow(/entry 1.*modelCode/);
  });

  it('rejects a score outside the tiers', () => {
    expect(() =>
      parsePracticalQuestionFile([
        {
          question: 'Q',
          practicalKind: 'CODE',
          modelCode: 'x',
          topicId: TOPIC,
          criticalThinkingScore: 55,
        },
      ]),
    ).toThrow(/entry 1.*criticalThinkingScore/);
  });

  it('rejects a non-array file', () => {
    expect(() => parsePracticalQuestionFile({})).toThrow(/array/);
  });

  it('rejects an empty array', () => {
    expect(() => parsePracticalQuestionFile([])).toThrow(/at least one question/);
  });

  it('rejects an unknown practicalKind', () => {
    expect(() =>
      parsePracticalQuestionFile([
        { question: 'Q', practicalKind: 'BOGUS', topicId: TOPIC, criticalThinkingScore: 40 },
      ]),
    ).toThrow(/entry 1.*practicalKind/);
  });
});

describe('topic reference (topicId or topicCode)', () => {
  const base = {
    question: 'Draw a use case diagram.',
    practicalKind: 'USE_CASE',
    modelDiagramXml: '<mxGraphModel/>',
    criticalThinkingScore: 60,
  };

  it('accepts a topicCode instead of a topicId', () => {
    const [entry] = parsePracticalQuestionFile([{ ...base, topicCode: '1.1.1.2' }]);
    expect(entry?.topicCode).toBe('1.1.1.2');
    expect(entry?.topicId).toBeUndefined();
  });

  it('rejects an entry that gives both topicId and topicCode', () => {
    expect(() =>
      parsePracticalQuestionFile([{ ...base, topicId: TOPIC, topicCode: '1.1.1.2' }]),
    ).toThrow(/entry 1.*exactly one of topicId or topicCode/);
  });

  it('rejects an entry that gives neither topicId nor topicCode', () => {
    expect(() => parsePracticalQuestionFile([base])).toThrow(
      /entry 1.*exactly one of topicId or topicCode/,
    );
  });
});

describe('findPracticalCandidates', () => {
  it('matches practical-looking questions only', () => {
    const ids = findPracticalCandidates([
      { id: 'a', text: 'Draw a class diagram for a bank.' },
      { id: 'b', text: 'Write a function that sums a list.' },
      { id: 'c', text: 'Explain TCP.' },
    ]);
    expect(ids).toEqual(['a', 'b']);
  });
});
