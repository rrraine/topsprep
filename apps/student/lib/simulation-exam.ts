import type { PracticeConfig } from '@topsprep/types';

/** Time limits a student can pick for the Simulation Exam, in minutes (0 = no limit). */
export const SIMULATION_TIME_LIMIT_OPTIONS = [0, 60, 90, 120, 180] as const;

export type SimulationTimeLimit = (typeof SIMULATION_TIME_LIMIT_OPTIONS)[number];

export interface SimulationOptions {
  check: 'each' | 'end';
  timeLimitMin: SimulationTimeLimit;
}

/** Feedback after each question and no timer, unless the student picks otherwise. */
export const DEFAULT_SIMULATION_OPTIONS: SimulationOptions = { check: 'each', timeLimitMin: 0 };

/**
 * @description The `PracticeConfig` a Simulation Exam session starts with: a TARGETED session
 * scoped to the fixed paper, not to a domain/subtopic/type. `count` is the paper's item count.
 */
export function buildSimulationConfig(
  examId: string,
  options: SimulationOptions,
  itemCount: number,
): PracticeConfig {
  return {
    domain: '',
    subtopicIds: [],
    types: [],
    count: itemCount,
    timeLimitMin: options.timeLimitMin,
    check: options.check,
    simulationExamId: examId,
  };
}

/** Whether a session config is a Simulation Exam attempt. */
export function isSimulationConfig(config: PracticeConfig | undefined): boolean {
  return typeof config?.simulationExamId === 'string';
}

/**
 * Whether closing/hiding the page should submit the session. Ordinary sessions are completed on
 * `pagehide`; a Simulation Exam attempt is never submitted that way, so a reload or tab close
 * cannot end it.
 */
export function shouldCompleteOnPageHide(config: PracticeConfig | undefined): boolean {
  return !isSimulationConfig(config);
}

/**
 * @description Seconds left on a Simulation Exam timer, derived from the server's `startedAt` so
 * the value is the same after a reload. `null` means no timer (no limit, or no valid start).
 */
export function simulationRemainingSeconds(
  startedAt: string,
  timeLimitMin: number | undefined,
  nowMs: number,
): number | null {
  const start = Date.parse(startedAt);
  if (!timeLimitMin || Number.isNaN(start)) return null;
  return Math.max(0, timeLimitMin * 60 - Math.floor((nowMs - start) / 1000));
}

/** A slot is answered once it has a graded result or the server saved it with feedback withheld. */
export function isAnsweredSlot(slot: { result: unknown | null; saved?: boolean }): boolean {
  return slot.result !== null || slot.saved === true;
}
