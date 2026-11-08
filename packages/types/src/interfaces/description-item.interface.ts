/**
 * Descriptive item content — lives in `ModelAnswer.modelText` (keyed by the question's id).
 * `question`/`aiExplanationText` are shared `Question`/`QuestionDraft` columns; `modelAnswerText`
 * here is the dedicated answer key the AI grading pipeline compares a student's answer against.
 * No per-item leniency pick anymore — `LeniencyLevel`/`DescriptiveGradingBands` were removed;
 * grading uses one fixed standard. A future redesigned rubric is deferred (open item, see
 * `TO-RESOLVE.md`). The optional context block lives in `ContextBlock`/`ContextBlockImage` —
 * shared across every item type, not just this one — see `PracticeItemContext`.
 */
export interface DescriptiveContentData {
  modelAnswerText: string;
  /** How many sub-questions the item has — the number of entries in `ModelAnswer.modelText`.
   *  Only set when there is more than one; `modelAnswerText` then holds every part's model answer,
   *  labelled "Question 1: …", so the answer (written the same way) is graded part by part. */
  subQuestionCount?: number;
}

/**
 * Critical Thinking item content — same shape and grading path as `DescriptiveContentData` (AI
 * rubric scoring against `modelAnswerText`, one fixed standard, no per-item leniency). Worth an
 * admin-adjustable `Question.criticalThinkingScore` instead of Descriptive's fixed 30 points,
 * matching `Pebble_Question_Bank.xlsx`'s `{40, 60, 80, 100}` tiers (`CRITICAL_THINKING_SCORE_TIERS`
 * in @topsprep/types) — a dedicated column, not JSON content.
 */
export interface CriticalThinkingContentData {
  modelAnswerText: string;
  /** How many sub-questions the item has — the number of entries in `ModelAnswer.modelText`.
   *  Only set when there is more than one; `modelAnswerText` then holds every part's model answer,
   *  labelled "Question 1: …", so the answer (written the same way) is graded part by part. Same
   *  convention as `DescriptiveContentData.subQuestionCount`. */
  subQuestionCount?: number;
}
