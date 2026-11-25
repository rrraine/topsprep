import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SIMULATION_OPTIONS,
  SIMULATION_TIME_LIMIT_OPTIONS,
  buildSimulationConfig,
  isAnsweredSlot,
  isSimulationConfig,
  shouldCompleteOnPageHide,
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
