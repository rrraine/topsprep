import type { PracticalCodeLanguage, PracticeConfig, PracticeItemAnswer } from '@topsprep/types';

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
 * Whether the attempt's results stay locked (server 403) until it is completed: a Simulation Exam
 * with feedback "at the end". Leaving such an attempt must wait for the completion to land.
 */
export function withholdsSimulationFeedback(config: PracticeConfig | undefined): boolean {
  return isSimulationConfig(config) && config?.check === 'end';
}

/**
 * @description What leaving a session should do once `completion` is in flight. When the results
 * are locked until completion (`mustComplete`), navigation waits for it and a failure keeps the
 * student on the page (`'stay'`) instead of landing on a 403 results page. Ordinary sessions
 * navigate straight away and let the completion finish in the background.
 */
export async function settleExit(
  completion: Promise<boolean>,
  mustComplete: boolean,
): Promise<'navigate' | 'stay'> {
  if (!mustComplete) {
    completion.catch(() => undefined);
    return 'navigate';
  }
  try {
    return (await completion) ? 'navigate' : 'stay';
  } catch {
    return 'stay';
  }
}

/** Polls `condition` every `intervalMs` until it holds (true) or `timeoutMs` passes (false). */
export async function waitUntil(
  condition: () => boolean,
  timeoutMs: number,
  intervalMs = 250,
): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (!condition()) {
    if (Date.now() >= deadline) return false;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  return true;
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

/**
 * @description The editor draft a saved answer maps back to (the inverse of `toFreeTextAnswer`):
 * an MCQ option id, one short answer per line, free text, a diagram's XML or code plus its
 * language. A revealed (never answered) question has no draft.
 */
export function draftFromAnswer(answer: PracticeItemAnswer | null): {
  draft: string;
  language?: PracticalCodeLanguage;
} {
  if (!answer) return { draft: '' };
  switch (answer.type) {
    case 'multiple-choice':
      return { draft: answer.selectedOptionId };
    case 'short-answer':
      return { draft: answer.answers.join('\n') };
    case 'description':
    case 'critical-thinking':
      return { draft: answer.text };
    case 'diagram':
      return { draft: answer.xml };
    case 'code':
      return { draft: answer.code, language: answer.language };
  }
}

/** Sorts items into the paper's order (`paperOrder` = question ids); unknown ids go last. */
export function orderByPaper<T extends { id: string }>(
  items: readonly T[],
  paperOrder: readonly string[],
): T[] {
  const rank = new Map(paperOrder.map((id, index) => [id, index]));
  const last = paperOrder.length;
  return [...items].sort((a, b) => (rank.get(a.id) ?? last) - (rank.get(b.id) ?? last));
}

/** One saved answer as the resume read returns it (`id` = question id). */
export interface SavedAnswerInput<R> {
  id: string;
  submittedAnswer: PracticeItemAnswer | null;
  /** The feedback the student already saw — `null` when feedback is withheld until the end. */
  result: R | null;
}

/**
 * @description Merges the student's saved answers into the paper's slot state: each answered slot
 * gets its draft back, plus its feedback (check "each") or the `saved` flag when the feedback is
 * withheld (check "end"), so it renders as answered and locked. Slots with no saved answer are
 * left untouched; saved answers for unknown questions are ignored.
 */
export function mergeSavedAnswers<
  S extends { item: { id: string }; draft: string; result: R | null; saved?: boolean },
  R,
>(slots: readonly S[], saved: readonly SavedAnswerInput<R>[]): S[] {
  const byId = new Map(saved.map((entry) => [entry.id, entry]));
  return slots.map((slot) => {
    const entry = byId.get(slot.item.id);
    if (!entry) return slot;
    return {
      ...slot,
      ...draftFromAnswer(entry.submittedAnswer),
      result: entry.result,
      ...(entry.result ? {} : { saved: true }),
    };
  });
}

/** The slot a resumed attempt opens on: the first unanswered one, else the last question. */
export function firstUnansweredIndex(
  slots: readonly { result: unknown | null; saved?: boolean }[],
): number {
  if (slots.length === 0) return 0;
  const index = slots.findIndex((slot) => !isAnsweredSlot(slot));
  return index === -1 ? slots.length - 1 : index;
}

/**
 * @description What the sidebar's score box shows for a Simulation Exam. With feedback at the end
 * the score is hidden (it would be 0 and would reveal nothing true) and the box counts answered
 * questions; with feedback after each question it is earned points out of the whole paper total.
 */
export function liveScoreDisplay(input: {
  check: 'each' | 'end';
  answered: number;
  total: number;
  earned: number;
  paperTotal: number;
}): { title: string; value: string } {
  if (input.check === 'end') {
    return { title: 'Answered', value: `${input.answered} of ${input.total}` };
  }
  return { title: 'Live score', value: `${input.earned} / ${input.paperTotal}` };
}

/** "1h 20m left" / "15m left" — whole minutes, rounded up so it never reads 0 before time is up. */
function formatTimeLeft(seconds: number): string {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m left`;
  return rest === 0 ? `${hours}h left` : `${hours}h ${rest}m left`;
}

/**
 * @description The lines the Review card and options page show for an open attempt: how many
 * questions are answered, and the time left (derived from the server start, like the in-exam
 * timer). `timeUp` means opening it goes straight to the results.
 */
export function describeOpenAttempt(
  open: {
    startedAt: string;
    timeLimitMin: number;
    answeredNumberCount: number;
    partialNumberCount: number;
    numberedQuestionCount: number;
  },
  nowMs: number,
): { progress: string; timeLeft: string | null; timeUp: boolean } {
  // By original question number: a number with several parts is answered once all of them are.
  const partly = open.partialNumberCount > 0 ? ` · ${open.partialNumberCount} partly answered` : '';
  const progress = `${open.answeredNumberCount} of ${open.numberedQuestionCount} answered${partly}`;
  const remaining = simulationRemainingSeconds(open.startedAt, open.timeLimitMin, nowMs);
  if (remaining === null) return { progress, timeLeft: null, timeUp: false };
  if (remaining === 0) return { progress, timeLeft: 'Time is up', timeUp: true };
  return { progress, timeLeft: formatTimeLeft(remaining), timeUp: false };
}

/**
 * @description The `PracticeConfig` an open attempt was started with, rebuilt from its summary so
 * the session host finds the same storage key (the config's JSON) and resumes it rather than
 * starting a new one.
 */
export function configForOpenAttempt(open: {
  simulationExamId: string;
  check: 'each' | 'end';
  timeLimitMin: number;
  totalCount: number;
}): PracticeConfig {
  const timeLimitMin = (SIMULATION_TIME_LIMIT_OPTIONS as readonly number[]).includes(
    open.timeLimitMin,
  )
    ? (open.timeLimitMin as SimulationTimeLimit)
    : 0;
  return buildSimulationConfig(
    open.simulationExamId,
    { check: open.check, timeLimitMin },
    open.totalCount,
  );
}
