import { PUBLISHED_QUESTION_FILTER, type Prisma } from '@topsprep/db';

/** One slot of a fixed simulation paper — see `SimulationExamItem`. */
export interface SimulationPaperItem {
  questionId: string;
  /** 1-based paper order. */
  position: number;
  /** Paper value of the question; overrides the question's own fixed points everywhere. */
  points: number;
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
    select: { questionId: true, position: true, points: true },
  });
}

/** `questionId` → paper points for a whole paper (one query, for per-session reuse). */
export function paperPointsById(paper: SimulationPaperItem[]): Map<string, number> {
  return new Map(paper.map((slot) => [slot.questionId, slot.points]));
}

/** Sum of a paper's points — `PracticeSessionSummary.paperTotalPoints`. */
export function paperTotalPoints(paper: SimulationPaperItem[]): number {
  return paper.reduce((sum, slot) => sum + slot.points, 0);
}
