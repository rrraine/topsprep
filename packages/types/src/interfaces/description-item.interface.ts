export type LeniencyLevel = 'lenient' | 'standard' | 'strict';

/** One row of a leniency band — a score-percentage range mapped to a 1–5 grading level. */
export interface DescriptionGradingBand {
  level: number;
  min: number;
  max: number;
}

/**
 * The full static rubric — one band list per leniency level. Matches
 * `DescriptionGradingConfig.bands` (a singleton row, system-wide policy, not admin-editable per
 * question); an admin authoring a Description item only picks which key applies
 * (`DescriptionContentData.leniencyLevel`).
 */
export type DescriptionGradingBands = Record<LeniencyLevel, DescriptionGradingBand[]>;

/**
 * Descriptive item content — lives in `ModelAnswer.modelText` (keyed by the question's id).
 * `question`/`aiExplanationText` are shared `Question`/`QuestionDraft` columns; `modelAnswerText`
 * here is the dedicated answer key the AI grading pipeline compares a student's answer against —
 * previously the shared `explanation` column doubled as both, but the schema now splits the two.
 * The optional context block lives in `ContextBlock`/`ContextBlockImage` — shared across every
 * item type, not just this one — see `PracticeItemContext`.
 */
export interface DescriptionContentData {
  leniencyLevel: LeniencyLevel;
  modelAnswerText: string;
}

/**
 * Critical Thinking item content — same shape and grading path as `DescriptionContentData`
 * (leniency-band AI scoring against `modelAnswerText`). Worth an admin-adjustable
 * `Question.criticalThinkingScore` instead of Descriptive's fixed 30 points, matching
 * `Pebble_Question_Bank.xlsx`'s `{40, 60, 80, 100}` tiers (`CRITICAL_THINKING_SCORE_TIERS` in
 * @topsprep/types) — a dedicated column now, not JSON content. No per-item rubric yet —
 * deferred; revisit if leniency bands prove too coarse for this type once real content exists.
 */
export interface CriticalThinkingContentData {
  leniencyLevel: LeniencyLevel;
  modelAnswerText: string;
}
