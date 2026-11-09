import { MOCK_EXAM_SUBJECTS, MOCK_EXAM_TOTAL_POINTS, type TopcitModuleCode } from '@topsprep/types';

/** Each older Mock Exam attempt counts for this fraction of the next-newer one, in the recency-
 *  weighted average `examHistoryScore` folds over. */
export const EXAM_RECENCY_DECAY = 0.7;

/** Attempt count at which the blend in `aggregateEstimatedScore` fully trusts Mock Exam history
 *  over practice-derived mastery. Below this, the two are blended proportionally. */
export const FULL_CONFIDENCE_EXAM_COUNT = 3;

export interface ExamHistoryEntry {
  projectedScore: number;
  generatedAt: Date;
}

/**
 * @description The score the student's current practice mastery alone implies: each TOPCIT
 * subject's mean topic mastery percent (from `subjectPercents`, itself a full-history BKT
 * aggregate — see `progress-sync/bkt.util.ts`), scaled by that subject's official point weight
 * (`MOCK_EXAM_SUBJECTS`), summed, and capped at `MOCK_EXAM_TOTAL_POINTS`. A subject with no
 * estimate yet (`percent === null`) contributes 0, not a guess.
 */
export function masteryImpliedScore(subjectPercents: Map<TopcitModuleCode, number | null>): number {
  const total = MOCK_EXAM_SUBJECTS.reduce((sum, subject) => {
    const percent = subjectPercents.get(subject.code) ?? null;
    return sum + (percent === null ? 0 : (percent / 100) * subject.points);
  }, 0);
  return Math.min(MOCK_EXAM_TOTAL_POINTS, Math.round(total));
}

/**
 * @description A recency-weighted mean of every past Mock Exam attempt's `projectedScore` —
 * oldest to newest get weights `EXAM_RECENCY_DECAY^(n-1) .. EXAM_RECENCY_DECAY^0`, normalized to
 * sum to 1, so the newest attempt counts most but none are discarded outright. `null` if `reports`
 * is empty. `reports` need not be pre-sorted.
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

export type AggregateScoreBasis = 'practice-only' | 'blended' | 'exam-history';

/**
 * @description The Dashboard's Total Estimated TOPCIT Score: a confidence-weighted blend of
 * `masteryScore` (practice across every session type, ever) and `examHistoryScore` (every past
 * Mock Exam attempt, recency-weighted) — not just the newest Mock Exam's own raw score. With zero
 * attempts, the score is practice-only. As attempts accumulate toward `FULL_CONFIDENCE_EXAM_COUNT`,
 * the blend shifts from mastery-implied toward exam-history-driven, since a full-length official-
 * format attempt is stronger evidence than practice alone — but practice still moves the score
 * between exams rather than freezing it at the last attempt.
 */
export function aggregateEstimatedScore(
  masteryScore: number,
  reports: ExamHistoryEntry[],
): { score: number; basis: AggregateScoreBasis } {
  if (reports.length === 0) {
    return { score: masteryScore, basis: 'practice-only' };
  }
  const examScore = examHistoryScore(reports)!;
  const examConfidence = Math.min(1, reports.length / FULL_CONFIDENCE_EXAM_COUNT);
  const score = Math.max(
    0,
    Math.min(
      MOCK_EXAM_TOTAL_POINTS,
      Math.round(examConfidence * examScore + (1 - examConfidence) * masteryScore),
    ),
  );
  return { score, basis: examConfidence >= 1 ? 'exam-history' : 'blended' };
}
