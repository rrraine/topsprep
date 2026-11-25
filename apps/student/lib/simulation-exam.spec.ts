import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SIMULATION_OPTIONS,
  SIMULATION_TIME_LIMIT_OPTIONS,
  buildSimulationConfig,
  configForOpenAttempt,
  isAnsweredSlot,
  describeOpenAttempt,
  draftFromAnswer,
  firstUnansweredIndex,
  isSimulationConfig,
  liveScoreDisplay,
  mergeSavedAnswers,
  orderByPaper,
  settleExit,
  shouldCompleteOnPageHide,
  waitUntil,
  withholdsSimulationFeedback,
  simulationRemainingSeconds,
} from './simulation-exam';

describe('simulation exam options', () => {
  it('offers the four simulation time limits plus no limit', () => {
    expect(SIMULATION_TIME_LIMIT_OPTIONS).toEqual([0, 60, 90, 120, 180]);
  });

  it('defaults to feedback after each question and no time limit', () => {
    expect(DEFAULT_SIMULATION_OPTIONS).toEqual({ check: 'each', timeLimitMin: 0 });
  });
});

describe('buildSimulationConfig', () => {
  it('builds a paper-scoped TARGETED config with the chosen options', () => {
    expect(buildSimulationConfig('exam-1', { check: 'end', timeLimitMin: 120 }, 25)).toEqual({
      domain: '',
      subtopicIds: [],
      types: [],
      count: 25,
      timeLimitMin: 120,
      check: 'end',
      simulationExamId: 'exam-1',
    });
  });

  it('is not a practical-only run', () => {
    expect(buildSimulationConfig('e', DEFAULT_SIMULATION_OPTIONS, 3).practicalOnly).toBeUndefined();
  });
});

describe('isSimulationConfig', () => {
  it('only matches a config with a simulation exam id', () => {
    expect(isSimulationConfig(buildSimulationConfig('e', DEFAULT_SIMULATION_OPTIONS, 3))).toBe(
      true,
    );
    expect(isSimulationConfig(undefined)).toBe(false);
    expect(
      isSimulationConfig({
        domain: 'M1',
        subtopicIds: [],
        types: [],
        count: 5,
        timeLimitMin: 0,
        check: 'each',
      }),
    ).toBe(false);
  });
});

describe('shouldCompleteOnPageHide', () => {
  it('keeps completing ordinary sessions when the page is hidden', () => {
    expect(shouldCompleteOnPageHide(undefined)).toBe(true);
    expect(
      shouldCompleteOnPageHide({
        domain: '',
        subtopicIds: [],
        types: [],
        count: 3,
        timeLimitMin: 0,
        check: 'each',
        practicalOnly: true,
      }),
    ).toBe(true);
  });

  it('never submits a simulation attempt on reload or tab close', () => {
    expect(
      shouldCompleteOnPageHide(buildSimulationConfig('e', DEFAULT_SIMULATION_OPTIONS, 3)),
    ).toBe(false);
  });
});

describe('simulationRemainingSeconds', () => {
  const start = '2026-11-25T01:00:00.000Z';
  const at = (seconds: number): number => Date.parse(start) + seconds * 1000;

  it('counts down from the server start time, so a reload keeps the same value', () => {
    expect(simulationRemainingSeconds(start, 60, at(0))).toBe(3600);
    expect(simulationRemainingSeconds(start, 60, at(125))).toBe(3475);
    expect(simulationRemainingSeconds(start, 60, at(125))).toBe(3475);
  });

  it('floors at zero once the limit has passed', () => {
    expect(simulationRemainingSeconds(start, 60, at(3600))).toBe(0);
    expect(simulationRemainingSeconds(start, 60, at(99999))).toBe(0);
  });

  it('is null with no limit or an unreadable start', () => {
    expect(simulationRemainingSeconds(start, 0, at(5))).toBeNull();
    expect(simulationRemainingSeconds(start, undefined, at(5))).toBeNull();
    expect(simulationRemainingSeconds('nope', 60, at(5))).toBeNull();
  });
});

describe('isAnsweredSlot', () => {
  it('counts a graded result or a saved-but-withheld answer', () => {
    expect(isAnsweredSlot({ result: null, saved: false })).toBe(false);
    expect(isAnsweredSlot({ result: null })).toBe(false);
    expect(isAnsweredSlot({ result: null, saved: true })).toBe(true);
    expect(isAnsweredSlot({ result: {} as never, saved: false })).toBe(true);
  });
});

describe('draftFromAnswer', () => {
  it('turns each saved answer shape back into the editor draft', () => {
    expect(draftFromAnswer({ type: 'multiple-choice', selectedOptionId: 'B' })).toEqual({
      draft: 'B',
    });
    expect(draftFromAnswer({ type: 'short-answer', answers: ['one', 'two'] })).toEqual({
      draft: 'one\ntwo',
    });
    expect(draftFromAnswer({ type: 'description', text: 'my essay' })).toEqual({
      draft: 'my essay',
    });
    expect(draftFromAnswer({ type: 'critical-thinking', text: 'my view' })).toEqual({
      draft: 'my view',
    });
    expect(draftFromAnswer({ type: 'diagram', xml: '<x/>' })).toEqual({ draft: '<x/>' });
    expect(draftFromAnswer({ type: 'code', code: 'print(1)', language: 'python' })).toEqual({
      draft: 'print(1)',
      language: 'python',
    });
  });

  it('gives an empty draft for a revealed (unanswered) question', () => {
    expect(draftFromAnswer(null)).toEqual({ draft: '' });
  });
});

describe('orderByPaper', () => {
  it('sorts items into paper order, unknown ids last', () => {
    const items = [{ id: 'c' }, { id: 'x' }, { id: 'a' }, { id: 'b' }];
    expect(orderByPaper(items, ['a', 'b', 'c']).map((i) => i.id)).toEqual(['a', 'b', 'c', 'x']);
  });
});

describe('mergeSavedAnswers', () => {
  interface TestResult {
    grading: { pointsAwarded: number };
  }
  interface TestSlot {
    item: { id: string };
    draft: string;
    result: TestResult | null;
    saved?: boolean;
  }
  const slot = (id: string): TestSlot => ({ item: { id }, draft: '', result: null });
  const fullResult = { grading: { pointsAwarded: 20 } };

  it('marks a withheld answer as saved with its own draft and no result', () => {
    const merged = mergeSavedAnswers<TestSlot, TestResult>(
      [slot('q1'), slot('q2')],
      [
        {
          id: 'q1',
          submittedAnswer: { type: 'multiple-choice', selectedOptionId: 'B' },
          result: null,
        },
      ],
    );
    expect(merged[0]).toMatchObject({ draft: 'B', saved: true, result: null });
    expect(merged[1]).toEqual(slot('q2'));
  });

  it('attaches the feedback for check "each" and does not flag it saved-only', () => {
    const merged = mergeSavedAnswers<TestSlot, TestResult>(
      [slot('q1')],
      [
        {
          id: 'q1',
          submittedAnswer: { type: 'multiple-choice', selectedOptionId: 'B' },
          result: fullResult,
        },
      ],
    );
    expect(merged[0]).toMatchObject({ draft: 'B', result: fullResult });
    expect(merged[0]?.saved).toBeUndefined();
  });

  it('ignores a saved answer for a question that is not on the paper', () => {
    const merged = mergeSavedAnswers<TestSlot, TestResult>(
      [slot('q1')],
      [{ id: 'zzz', submittedAnswer: null, result: null }],
    );
    expect(merged).toEqual([slot('q1')]);
  });
});

describe('firstUnansweredIndex', () => {
  it('points at the first slot with no result and not saved', () => {
    expect(
      firstUnansweredIndex([
        { result: {}, saved: undefined },
        { result: null, saved: true },
        { result: null },
        { result: null },
      ]),
    ).toBe(2);
  });

  it('stays on the last question when everything is answered, and 0 for an empty paper', () => {
    expect(firstUnansweredIndex([{ result: {} }, { result: null, saved: true }])).toBe(1);
    expect(firstUnansweredIndex([])).toBe(0);
  });
});

describe('liveScoreDisplay', () => {
  it('hides the score for feedback at the end and shows how many are answered', () => {
    expect(
      liveScoreDisplay({ check: 'end', answered: 3, total: 50, earned: 0, paperTotal: 1000 }),
    ).toEqual({ title: 'Answered', value: '3 of 50' });
  });

  it('shows earned points out of the whole paper for feedback after each question', () => {
    expect(
      liveScoreDisplay({ check: 'each', answered: 3, total: 50, earned: 45, paperTotal: 1000 }),
    ).toEqual({ title: 'Live score', value: '45 / 1000' });
  });
});

describe('describeOpenAttempt', () => {
  const start = Date.parse('2026-09-08T10:00:00Z');
  const open = (over: Record<string, unknown> = {}): Parameters<typeof describeOpenAttempt>[0] => ({
    startedAt: '2026-09-08T10:00:00Z',
    timeLimitMin: 0,
    answeredNumberCount: 4,
    partialNumberCount: 0,
    numberedQuestionCount: 20,
    ...over,
  });

  it('untimed: shows progress only', () => {
    expect(describeOpenAttempt(open(), start + 5000)).toEqual({
      progress: '4 of 20 answered',
      timeLeft: null,
      timeUp: false,
    });
  });

  it('timed: shows the time left derived from the start', () => {
    const result = describeOpenAttempt(open({ timeLimitMin: 120 }), start + 40 * 60_000);
    expect(result).toEqual({
      progress: '4 of 20 answered',
      timeLeft: '1h 20m left',
      timeUp: false,
    });
  });

  it('timed: reports time up once the limit has passed', () => {
    const result = describeOpenAttempt(open({ timeLimitMin: 60 }), start + 61 * 60_000);
    expect(result).toEqual({ progress: '4 of 20 answered', timeLeft: 'Time is up', timeUp: true });
  });

  it('counts numbers and mentions a partly answered one', () => {
    const result = describeOpenAttempt(
      open({ answeredNumberCount: 1, partialNumberCount: 2 }),
      start,
    );
    expect(result.progress).toBe('1 of 20 answered · 2 partly answered');
  });

  it('under an hour left reads in minutes', () => {
    expect(describeOpenAttempt(open({ timeLimitMin: 60 }), start + 45 * 60_000).timeLeft).toBe(
      '15m left',
    );
  });
});

describe('configForOpenAttempt', () => {
  it('rebuilds exactly the config the attempt started with (so the storage key matches)', () => {
    const started = buildSimulationConfig('exam-1', { check: 'end', timeLimitMin: 90 }, 25);
    const rebuilt = configForOpenAttempt({
      simulationExamId: 'exam-1',
      check: 'end',
      timeLimitMin: 90,
      totalCount: 25,
    });
    expect(JSON.stringify(rebuilt)).toBe(JSON.stringify(started));
  });
});

describe('withholdsSimulationFeedback', () => {
  it('is true only for a simulation attempt that checks at the end', () => {
    const end = buildSimulationConfig('e', { check: 'end', timeLimitMin: 0 }, 3);
    const each = buildSimulationConfig('e', { check: 'each', timeLimitMin: 0 }, 3);
    expect(withholdsSimulationFeedback(end)).toBe(true);
    expect(withholdsSimulationFeedback(each)).toBe(false);
    expect(withholdsSimulationFeedback(undefined)).toBe(false);
  });
});

describe('settleExit', () => {
  it('waits for completion before navigating when the attempt must complete first', async () => {
    const order: string[] = [];
    const complete = new Promise<boolean>((resolve) =>
      setTimeout(() => {
        order.push('completed');
        resolve(true);
      }, 5),
    );
    const outcome = await settleExit(complete, true);
    order.push('navigate');
    expect(outcome).toBe('navigate');
    expect(order).toEqual(['completed', 'navigate']);
  });

  it('stays (so the retry state shows) when completion fails for a must-complete attempt', async () => {
    await expect(settleExit(Promise.resolve(false), true)).resolves.toBe('stay');
    await expect(settleExit(Promise.reject(new Error('net')), true)).resolves.toBe('stay');
  });

  it('navigates immediately, without waiting, for ordinary sessions', async () => {
    const never = new Promise<boolean>(() => undefined);
    await expect(settleExit(never, false)).resolves.toBe('navigate');
    await expect(settleExit(Promise.reject(new Error('net')), false)).resolves.toBe('navigate');
  });
});

describe('waitUntil', () => {
  it('resolves true as soon as the condition holds', async () => {
    let calls = 0;
    await expect(waitUntil(() => ++calls >= 3, 1000, 1)).resolves.toBe(true);
  });

  it('resolves false when the timeout passes first', async () => {
    const check = vi.fn(() => false);
    await expect(waitUntil(check, 20, 5)).resolves.toBe(false);
    expect(check).toHaveBeenCalled();
  });
});
