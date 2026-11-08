import type { ReportProblemType } from '@topsprep/types';
import { QUESTION_REPORT_REASONS, type QuestionReport } from '@topsprep/ui';
import { submitProblemReport } from './account-api';

/** Where the question was reported from — saved as the report's `page`. */
export type QuestionReportSurface = 'Practice' | 'Session results' | 'Mock Exam' | 'Pre-assessment';

const REASON_TO_TYPE: Record<QuestionReport['reason'], ReportProblemType> = {
  'wrong-answer': 'wrong-answer',
  unclear: 'content-issue',
  typo: 'content-issue',
  other: 'other',
};

/**
 * @description Sends a "Report this question" report through the existing
 * `POST /student/report-problem` endpoint. That table has no item column, so the question's id
 * and number go at the top of the description, where an admin reading the report can find them.
 * @param surface - The screen the question was on.
 * @param itemId - The question's content-bank (or pre-assessment) id.
 * @param questionNumber - Its 1-based position on screen.
 * @param report - The reason and details the student entered.
 */
export async function reportQuestion(
  surface: QuestionReportSurface,
  itemId: string,
  questionNumber: number,
  report: QuestionReport,
): Promise<void> {
  const reasonLabel =
    QUESTION_REPORT_REASONS.find((reason) => reason.id === report.reason)?.label ?? report.reason;
  const lines = [
    `Question report — item ${itemId} (question ${questionNumber})`,
    `Reason: ${reasonLabel}`,
  ];
  if (report.details) lines.push('', report.details);

  await submitProblemReport({
    type: REASON_TO_TYPE[report.reason],
    page: surface,
    description: lines.join('\n'),
  });
}
