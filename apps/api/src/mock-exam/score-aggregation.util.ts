import { MOCK_EXAM_SUBJECTS, MOCK_EXAM_TOTAL_POINTS, type TopcitModuleCode } from '@topsprep/types';

/** Each older Mock Exam attempt counts for this fraction of the next-newer one, in the recency-
 *  weighted average `examHistoryScore` folds over. */
export const EXAM_RECENCY_DECAY = 0.7;

export interface ExamHistoryEntry {
  projectedScore: number;
  generatedAt: Date;
}

/**
 * @description The score a student's practice mastery alone implies — backs the Dashboard/
 * Progress "Rough Practice Progress" indicator: each TOPCIT subject's mean topic mastery percent
 * (from `subjectPercents`, fed the practice-only BKT aggregate from
 * `ProgressSyncService.getPracticeOnlyMasteryEstimates` — Zen/Targeted evidence only, excluding
 * Mock Exam), scaled by that subject's official point weight (`MOCK_EXAM_SUBJECTS`), summed, and
 * capped at `MOCK_EXAM_TOTAL_POINTS`. A subject with no estimate yet (`percent === null`)
 * contributes 0, not a guess.
 */
export function masteryImpliedScore(subjectPercents: Map<TopcitModuleCode, number | null>): number {
  const total = MOCK_EXAM_SUBJECTS.reduce((sum, subject) => {
    const percent = subjectPercents.get(subject.code) ?? null;
    return sum + (percent === null ? 0 : (percent / 100) * subject.points);
  }, 0);
  return Math.min(MOCK_EXAM_TOTAL_POINTS, Math.round(total));
}

/**
 * @description The Dashboard/Progress "Estimated TOPCIT Score" itself: a recency-weighted mean of
 * every past Mock Exam attempt's `projectedScore` — oldest to newest get weights
 * `EXAM_RECENCY_DECAY^(n-1) .. EXAM_RECENCY_DECAY^0`, normalized to sum to 1, so the newest
 * attempt counts most but none are discarded outright. `null` if `reports` is empty — there is no
 * practice-mastery fallback; the score is Mock-Exam-only by design (see `CLOSED_DECISIONS.md`).
 * `reports` need not be pre-sorted.
 */
export function examHistoryScore(reports: ExamHistoryEntry[]): number | null {
  if (reports.length === 0) return null;
  const ordered = [...reports].sort((a, b) => a.generatedAt.getTime() - b.generatedAt.getTime());
  const weights = ordered.map((_, index) => EXAM_RECENCY_DECAY ** (ordered.length - 1 - index));
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  const weighted = ordered.reduce(
    (sum, report, index) => sum + report.projectedScore * weights[index]!,
    0,
  );
  return weighted / weightSum;
}
