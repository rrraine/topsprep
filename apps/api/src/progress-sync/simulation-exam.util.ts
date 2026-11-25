import { PUBLISHED_QUESTION_FILTER, type Prisma } from '@topsprep/db';
import { SIMULATION_UNTIMED_STALE_DAYS } from './constants/simulation-exam.constant.js';

/** One slot of a fixed simulation paper — see `SimulationExamItem`. */
export interface SimulationPaperItem {
  questionId: string;
  /** 1-based paper order. */
  position: number;
  /** Paper value of the question; overrides the question's own fixed points everywhere. */
  points: number;
  /** The original TOPCIT question number (several parts share one). */
  displayNumber: number;
  /** 1, 2, 3... for a part of a multi-part question; `null` for a single-part question. */
  partNumber: number | null;
}

/** A slot's place in the original numbering, see `SimulationPaperItem`. */
export interface PaperSlotNumbers {
  displayNumber: number;
  partNumber: number | null;
}

type SimulationDb = Pick<Prisma.TransactionClient, 'simulationExamItem'>;

/**
 * @description Loads a simulation paper in `position` order — the single source of truth for what
 * a Simulation Exam attempt serves, grades and totals. Only slots whose question is published
 * (has a `QuestionItem`) are returned, so a half-imported paper (a slot whose question was never
 * approved, or was since unpublished) is never served: the paper is simply shorter, and an exam
 * with no published slot reads as "no simulation exam available". Deliberately NOT filtered with
 * `POOL_QUESTION_FILTER` — simulation questions are excluded from every pool by design.
 * Returns `[]` for an unknown exam id.
 */
export async function loadSimulationPaper(
  db: SimulationDb,
  examId: string,
): Promise<SimulationPaperItem[]> {
  return db.simulationExamItem.findMany({
    where: { examId, question: PUBLISHED_QUESTION_FILTER },
    orderBy: { position: 'asc' },
    select: {
      questionId: true,
      position: true,
      points: true,
      displayNumber: true,
      partNumber: true,
    },
  });
}

/** `questionId` → paper points for a whole paper (one query, for per-session reuse). */
export function paperPointsById(paper: SimulationPaperItem[]): Map<string, number> {
  return new Map(paper.map((slot) => [slot.questionId, slot.points]));
}

/** `questionId` to original question number and part, for a whole paper. */
export function paperNumbersById(paper: SimulationPaperItem[]): Map<string, PaperSlotNumbers> {
  return new Map(
    paper.map((slot) => [
      slot.questionId,
      { displayNumber: slot.displayNumber, partNumber: slot.partNumber },
    ]),
  );
}

/** How many original TOPCIT questions a paper has: distinct display numbers, so parts count once. */
export function numberedQuestionCount(paper: SimulationPaperItem[]): number {
  return new Set(paper.map((slot) => slot.displayNumber)).size;
}

/**
 * @description How many original numbers a student has answered on a paper. A number is
 * `answered` only when every one of its parts has a response; a number with some (not all) parts
 * answered is `partial`. Answered ids that are not on the paper are ignored.
 */
export function countAnsweredNumbers(
  paper: SimulationPaperItem[],
  answeredQuestionIds: ReadonlySet<string>,
): { answered: number; partial: number } {
  const byNumber = new Map<number, { total: number; done: number }>();
  for (const slot of paper) {
    const entry = byNumber.get(slot.displayNumber) ?? { total: 0, done: 0 };
    entry.total += 1;
    if (answeredQuestionIds.has(slot.questionId)) entry.done += 1;
    byNumber.set(slot.displayNumber, entry);
  }
  let answered = 0;
  let partial = 0;
  for (const { total, done } of byNumber.values()) {
    if (done === total) answered += 1;
    else if (done > 0) partial += 1;
  }
  return { answered, partial };
}

/** Sum of a paper's points — `PracticeSessionSummary.paperTotalPoints`. */
export function paperTotalPoints(paper: SimulationPaperItem[]): number {
  return paper.reduce((sum, slot) => sum + slot.points, 0);
}

interface SimulationConfigShape {
  simulationExamId?: unknown;
  check?: unknown;
  timeLimitMin?: unknown;
}

/**
 * Whether a session's stored `config` is a Simulation Exam attempt that withholds all feedback
 * until it is completed (`check: 'end'`). Server-side enforcement: the response to an answer or a
 * reveal, and the Results/review reads, must carry no key, explanation or correctness while it
 * runs. Zen, Targeted and Playground sessions never match.
 */
export function withholdsSimulationFeedback(config: unknown): boolean {
  const stored = config as SimulationConfigShape | null;
  return typeof stored?.simulationExamId === 'string' && stored.check === 'end';
}

/**
 * Whether a Simulation Exam attempt is past `startedAt + timeLimitMin` plus the grace period. A
 * limit of 0 or none never expires; a non-simulation config never expires here.
 */
export function isSimulationTimeUp(
  config: unknown,
  startedAt: Date,
  graceSeconds: number,
  now: Date = new Date(),
): boolean {
  const stored = config as SimulationConfigShape | null;
  if (typeof stored?.simulationExamId !== 'string') return false;
  const limit = stored.timeLimitMin;
  if (typeof limit !== 'number' || limit <= 0) return false;
  return now.getTime() > startedAt.getTime() + (limit * 60 + graceSeconds) * 1000;
}

/**
 * Whether the stale-session sweep may abandon a Simulation Exam attempt: only an untimed one, and
 * only after `SIMULATION_UNTIMED_STALE_DAYS`. A timed attempt is never abandoned — once its limit
 * passes the sweep submits it (see `isSimulationTimeUp`).
 */
export function isSimulationAttemptStale(
  config: unknown,
  startedAt: Date,
  now: Date = new Date(),
): boolean {
  const limit = (config as SimulationConfigShape | null)?.timeLimitMin;
  if (typeof limit === 'number' && limit > 0) return false;
  return now.getTime() - startedAt.getTime() > SIMULATION_UNTIMED_STALE_DAYS * 86_400_000;
}
