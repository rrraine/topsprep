import { QuestionType } from '@topsprep/db';
import { describe, expect, it } from 'vitest';
import type { SessionDomainDeltaRow, SessionResponseDetail } from '../progress-sync/index.js';
import {
  buildSessionResult,
  buildSessionResultDomainDeltas,
  buildSessionResultItems,
  buildSessionResultTopicDeltas,
  sessionResultTitle,
  targetedSessionLabel,
} from './session-result.util.js';

function mcqResponse(overrides: Partial<SessionResponseDetail> = {}): SessionResponseDetail {
  return {
    questionId: 'item_1',
    answered: true,
    isCorrect: true,
    pointsAwarded: 5,
    maxPoints: 5,
    responsePayload: { type: 'multiple-choice', selectedOptionId: 'Hiding internal state' },
    type: QuestionType.MULTIPLE_CHOICE,
    criticalThinkingScore: null,
    question: 'What does encapsulation mean?',
    aiExplanationText: 'It hides internal state. Clients only see the public interface.',
    mcqOption: {
      options: ['Hiding internal state', 'Inheriting behavior'],
      correctAnswer: ['Hiding internal state'],
    },
    modelAnswer: null,
    domainCode: 'M1',
    domainName: 'Software Development',
    topicId: 'topic_1',
    topicName: 'Encapsulation',
    ...overrides,
  };
}

describe('buildSessionResultItems', () => {
  it('maps a correct MCQ response to "right" with readable option text', () => {
    const [item] = buildSessionResultItems([mcqResponse()]);

    expect(item?.status).toBe('right');
    expect(item?.yourAnswer).toBe('Hiding internal state');
    expect(item?.correctAnswer).toBe('Hiding internal state');
    expect(item?.why).toBe('It hides internal state.');
    expect(item?.index).toBe(1);
    expect(item?.domain).toBe('M1');
    expect(item?.domainName).toBe('Software Development');
  });

  it('maps a wrong MCQ response, showing what was actually picked vs. the right option', () => {
    const [item] = buildSessionResultItems([
      mcqResponse({
        isCorrect: false,
        pointsAwarded: 0,
        responsePayload: { type: 'multiple-choice', selectedOptionId: 'Inheriting behavior' },
      }),
    ]);

    expect(item?.status).toBe('wrong');
    expect(item?.yourAnswer).toBe('Inheriting behavior');
    expect(item?.correctAnswer).toBe('Hiding internal state');
  });

  it('reports "No answer" for a revealed-as-miss response (null payload)', () => {
    const [item] = buildSessionResultItems([
      mcqResponse({ isCorrect: false, pointsAwarded: 0, responsePayload: null }),
    ]);

    expect(item?.yourAnswer).toBe('No answer');
  });

  it('maps an ungraded response (isCorrect null) to "self"', () => {
    const [item] = buildSessionResultItems([mcqResponse({ isCorrect: null, pointsAwarded: null })]);

    expect(item?.status).toBe('self');
    expect(item?.points).toBe(0);
  });

  it('lists a skipped question as "unanswered", 0 of its full points, with "No answer"', () => {
    const [item] = buildSessionResultItems([
      mcqResponse({
        answered: false,
        isCorrect: null,
        pointsAwarded: null,
        maxPoints: null,
        responsePayload: null,
      }),
    ]);

    expect(item).toMatchObject({
      status: 'unanswered',
      points: 0,
      yourAnswer: 'No answer',
      correctAnswer: 'Hiding internal state',
    });
    expect(item?.maxPoints).toBeGreaterThan(0);
  });

  it('reads a Short Answer (Identification) response against its accepted answers', () => {
    const [item] = buildSessionResultItems([
      mcqResponse({
        type: QuestionType.SHORT_ANSWER,
        isCorrect: true,
        responsePayload: { type: 'short-answer', answers: ['Stack', 'Queue'] },
        mcqOption: { options: [], correctAnswer: ['Stack', 'Queue'] },
        modelAnswer: null,
      }),
    ]);

    expect(item?.yourAnswer).toBe('Stack, Queue');
    expect(item?.correctAnswer).toBe('Stack, Queue');
  });

  it('reads a Description response and uses the stored model answer text', () => {
    const [item] = buildSessionResultItems([
      mcqResponse({
        type: QuestionType.DESCRIPTIVE,
        isCorrect: false,
        responsePayload: { type: 'description', text: 'My essay answer.' },
        aiExplanationText: 'A strong answer covers X, Y and Z. Partial credit for X alone.',
        mcqOption: null,
        modelAnswer: {
          modelText: ['A strong answer covers X, Y and Z. Partial credit for X alone.'],
        },
      }),
    ]);

    expect(item?.yourAnswer).toBe('My essay answer.');
    expect(item?.correctAnswer).toBe(
      'A strong answer covers X, Y and Z. Partial credit for X alone.',
    );
    expect(item?.why).toBe('A strong answer covers X, Y and Z.');
  });

  it('numbers items by their position in answer order, not their questionId', () => {
    const items = buildSessionResultItems([
      mcqResponse({ questionId: 'item_1' }),
      mcqResponse({ questionId: 'item_2' }),
    ]);

    expect(items.map((item) => item.index)).toEqual([1, 2]);
  });
});

describe('buildSessionResultDomainDeltas', () => {
  it('rounds from/to and carries inSession through', () => {
    const rows: SessionDomainDeltaRow[] = [
      { code: 'M1', name: 'Software Development', from: 31.4, to: 34.6, inSession: true },
      { code: 'M2', name: 'Data Structures', from: 50, to: 50, inSession: false },
    ];

    expect(buildSessionResultDomainDeltas(rows)).toEqual([
      { code: 'M1', name: 'Software Development', from: 31, to: 35, inSession: true },
      { code: 'M2', name: 'Data Structures', from: 50, to: 50, inSession: false },
    ]);
  });
});

describe('sessionResultTitle', () => {
  it('names the session by mode and ordinal', () => {
    expect(sessionResultTitle('ZEN', 3)).toBe('Zen Session #3 complete');
    expect(sessionResultTitle('TARGETED', 7)).toBe('Practice Session #7 complete');
    expect(sessionResultTitle('MOCK_EXAM', 2)).toBe('Mock Exam #2 review');
  });

  it('names a Practical Playground run by its own label, not Practice Session', () => {
    expect(sessionResultTitle('TARGETED', 4, true)).toBe('Practical Playground #4 complete');
    expect(sessionResultTitle('TARGETED', 4, false)).toBe('Practice Session #4 complete');
    expect(sessionResultTitle('ZEN', 3, true)).toBe('Zen Session #3 complete');
  });
});

describe('sessionResultTitle (simulation)', () => {
  it('names a simulation run "TOPCIT Simulation Exam #N"', () => {
    expect(sessionResultTitle('TARGETED', 2, false, true)).toBe(
      'TOPCIT Simulation Exam #2 complete',
    );
  });

  it('leaves the other modes untouched', () => {
    expect(sessionResultTitle('TARGETED', 2, false, false)).toBe('Practice Session #2 complete');
    expect(sessionResultTitle('ZEN', 2, false, false)).toBe('Zen Session #2 complete');
  });
});

describe('buildSessionResult (simulation)', () => {
  const base = {
    id: 's1',
    mode: 'TARGETED' as const,
    sessionNumber: 1,
    domainDeltas: [],
    topicDeltas: null,
  };

  it('carries the paper total for a simulation run and lists the whole paper', () => {
    const result = buildSessionResult({
      ...base,
      simulation: true,
      paperTotalPoints: 510,
      responses: [
        mcqResponse(),
        mcqResponse({
          questionId: 'item_2',
          answered: false,
          isCorrect: null,
          pointsAwarded: null,
          maxPoints: 20,
        }),
      ],
    });
    expect(result.paperTotalPoints).toBe(510);
    expect(result.title).toBe('TOPCIT Simulation Exam #1 complete');
    expect(result.items).toHaveLength(2);
    expect(result.items[1]?.status).toBe('unanswered');
  });

  it("carries each row's original question number and part, with its own points", () => {
    const result = buildSessionResult({
      ...base,
      simulation: true,
      paperTotalPoints: 510,
      responses: [
        mcqResponse({ displayNumber: 1, partNumber: null }),
        mcqResponse({ questionId: 'item_2', displayNumber: 2, partNumber: 1, maxPoints: 20 }),
        mcqResponse({ questionId: 'item_3', displayNumber: 2, partNumber: 2, maxPoints: 30 }),
      ],
    });
    expect(
      result.items.map((row) => [row.displayNumber, row.partNumber, row.maxPoints, row.points]),
    ).toEqual([
      [1, null, 5, 5],
      [2, 1, 20, 5],
      [2, 2, 30, 5],
    ]);
  });

  it('leaves the number fields off ordinary sessions', () => {
    const [row] = buildSessionResult({ ...base, responses: [mcqResponse()] }).items;
    expect('displayNumber' in row!).toBe(false);
    expect('partNumber' in row!).toBe(false);
  });

  it('omits paperTotalPoints for ordinary sessions', () => {
    const result = buildSessionResult({ ...base, responses: [mcqResponse()] });
    expect('paperTotalPoints' in result).toBe(false);
  });
});

describe('buildSessionResultTopicDeltas', () => {
  it("counts each chosen topic's given, answered and correct questions", () => {
    const rows = buildSessionResultTopicDeltas(
      [
        { topicId: 'topic_1', name: 'Encapsulation', from: 40.4, to: 55.6, inSession: true },
        { topicId: 'topic_2', name: 'Inheritance', from: 30, to: 30, inSession: false },
      ],
      [
        mcqResponse({ questionId: 'a', isCorrect: true }),
        mcqResponse({ questionId: 'b', isCorrect: false }),
        mcqResponse({ questionId: 'c', answered: false, isCorrect: null }),
        mcqResponse({ questionId: 'd', topicId: 'topic_2', answered: false, isCorrect: null }),
      ],
    );

    expect(rows).toEqual([
      {
        topicId: 'topic_1',
        name: 'Encapsulation',
        from: 40,
        to: 56,
        inSession: true,
        correct: 1,
        answered: 2,
        total: 3,
      },
      {
        topicId: 'topic_2',
        name: 'Inheritance',
        from: 30,
        to: 30,
        inSession: false,
        correct: 0,
        answered: 0,
        total: 1,
      },
    ]);
  });
});

describe('targetedSessionLabel', () => {
  it('names a single-topic session by its topic', () => {
    expect(targetedSessionLabel(['Software Reuse'])).toBe('Software Reuse');
  });

  it('collapses extra topics into "+N more"', () => {
    expect(targetedSessionLabel(['Software Reuse', 'Testing', 'Design Patterns'])).toBe(
      'Software Reuse +2 more',
    );
  });

  it('falls back when no topic name resolves', () => {
    expect(targetedSessionLabel([])).toBe('Targeted practice');
  });
});
