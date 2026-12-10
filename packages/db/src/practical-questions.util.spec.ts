import {
  classifyDrawnStatement,
  guessDiagramKind,
  parseSubQuestionPartKinds,
} from '@topsprep/types';
import { describe, expect, it } from 'vitest';
import {
  findDrawnSubQuestionCandidates,
  findPracticalCandidates,
  parsePracticalQuestionFile,
} from './practical-questions.util.js';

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

  it('accepts a fill-in-the-blank CODE item with one answer per blank', () => {
    const [entry] = parsePracticalQuestionFile([
      {
        question: 'Q',
        practicalKind: 'CODE',
        blankAnswers: ['<=', 'mid + 1'],
        topicId: TOPIC,
        criticalThinkingScore: 60,
      },
    ]);
    expect(entry?.blankAnswers).toEqual(['<=', 'mid + 1']);
    expect(entry?.modelCode).toBeUndefined();
  });

  it('rejects blankAnswers with fewer than two answers, a blank one, or alongside modelCode', () => {
    const base = {
      question: 'Q',
      practicalKind: 'CODE',
      topicId: TOPIC,
      criticalThinkingScore: 40,
    };
    for (const bad of [
      { ...base, blankAnswers: ['x'] },
      { ...base, blankAnswers: ['x', '  '] },
      { ...base, blankAnswers: ['x', 'y'], modelCode: 'z' },
    ]) {
      expect(() => parsePracticalQuestionFile([bad])).toThrow(/entry 1.*(blankAnswers|modelCode)/);
    }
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

const multiPart = (...parts: string[]): string =>
  [
    'A social media app has users who follow users.',
    '///SUBQUESTIONS',
    ...parts.map((part, i) => `///(${i + 1})\n${part}`),
  ].join('\n');

describe('findDrawnSubQuestionCandidates', () => {
  it('finds a written sub-question that asks for a diagram, with its kind', () => {
    const text = multiPart('Draw the UML class diagram.', 'Explain how the feed is built.');
    expect(findDrawnSubQuestionCandidates([{ id: 'q1', text }])).toEqual([
      {
        id: 'q1',
        part: 1,
        kind: 'CLASS',
        mixed: false,
        statement: 'Draw the UML class diagram.',
      },
    ]);
  });

  it('skips a part already marked as drawn, and questions with no sub-questions', () => {
    const marked = multiPart('Draw it.').replace('///(1)', '///(1:CLASS)');
    expect(findDrawnSubQuestionCandidates([{ id: 'q1', text: marked }])).toEqual([]);
    expect(
      findDrawnSubQuestionCandidates([{ id: 'q2', text: 'Draw a class diagram for a library.' }]),
    ).toEqual([]);
  });

  it('does not flag a part that only refers to or explains a diagram', () => {
    const text = multiPart(
      'Explain the class diagram in the [Context].',
      'What does the arrow mean?',
    );
    expect(findDrawnSubQuestionCandidates([{ id: 'q1', text }])).toEqual([]);
  });

  it('reports every drawn part of a question', () => {
    const text = multiPart('Create a use case diagram.', 'Design an ERD for the data.');
    expect(
      findDrawnSubQuestionCandidates([{ id: 'q1', text }]).map((c) => [c.part, c.kind]),
    ).toEqual([
      [1, 'USE_CASE'],
      [2, 'ERD'],
    ]);
  });
});

describe('guessDiagramKind', () => {
  it('maps wording to a kind and falls back to other diagram', () => {
    expect(guessDiagramKind('Draw the sequence diagram')).toBe('SEQUENCE');
    expect(guessDiagramKind('Draw the activity diagram with swimlanes')).toBe('ACTIVITY');
    expect(guessDiagramKind('Draw a state machine diagram')).toBe('STATE');
    expect(guessDiagramKind('Draw a flow chart')).toBe('FLOWCHART');
    expect(guessDiagramKind('Draw a network diagram')).toBe('OTHER_DIAGRAM');
  });
});

describe('classifyDrawnStatement', () => {
  it('treats a plain drawing request as drawn, with its kind', () => {
    expect(classifyDrawnStatement('Draw the UML use case diagram. (15 pts)')).toEqual({
      kind: 'USE_CASE',
      mixed: false,
    });
    expect(
      classifyDrawnStatement('Draw the UML state machine diagram including the `do` activity.')
        .kind,
    ).toBe('STATE');
  });

  it('keeps a request that also asks for words out of the drawn parts, flagged for splitting', () => {
    expect(classifyDrawnStatement('Draw (describe) an object diagram for an order.')).toEqual({
      kind: null,
      mixed: true,
    });
    expect(
      classifyDrawnStatement('Draw the deployment diagram in words and discuss one trade-off.')
        .mixed,
    ).toBe(true);
    expect(
      classifyDrawnStatement(
        'Propose and draw a better class diagram, and discuss when it is enough.',
      ).mixed,
    ).toBe(true);
  });

  it('ignores a statement that is not a drawing request', () => {
    expect(classifyDrawnStatement('Explain why the link is composition.')).toEqual({
      kind: null,
      mixed: false,
    });
  });
});

describe('parseSubQuestionPartKinds (inferred)', () => {
  const text = [
    'A social media app.',
    '///SUBQUESTIONS',
    '///(1)',
    'Draw the UML class diagram.',
    '///(2)',
    'Explain how the feed is built.',
    '///(3:SEQUENCE)',
    'Draw the sequence of a post.',
  ].join('\n');

  it('reads only explicit markers by default', () => {
    expect(parseSubQuestionPartKinds(text)).toEqual([null, null, 'SEQUENCE']);
  });

  it('also treats an unmarked plain "draw the diagram" part as drawn when inferring', () => {
    expect(parseSubQuestionPartKinds(text, { infer: true })).toEqual(['CLASS', null, 'SEQUENCE']);
  });
});
