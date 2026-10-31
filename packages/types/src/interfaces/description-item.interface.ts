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
 * Descriptive item content — lives in `PracticeItem.contentData`/`ItemDraft.contentData`.
 * `question`/`explanation` are the shared columns (every item type has both); `explanation`
 * additionally doubles as the model answer the (not-yet-built) AI grading pipeline compares a
 * student's answer against. The optional context block that used to live here as `scenario` is
 * now `PracticeItem.context`/`ItemDraft.context` — shared across every item type, not just this
 * one — see `PracticeItemContext`.
 */
export interface DescriptionContentData {
  leniencyLevel: LeniencyLevel;
}

/**
 * Critical Thinking item content — same shape and grading path as `DescriptionContentData`
 * (leniency-band AI scoring against `explanation` as the model answer), plus an admin-adjustable
 * `totalScore` instead of Descriptive's fixed 30 points, matching
 * `Pebble_Question_Bank.xlsx`'s `{40, 60, 80, 100}` tiers (`CRITICAL_THINKING_TOTAL_SCORE_RANGE`
 * in @topsprep/types). No per-item rubric yet — deferred; revisit if leniency bands prove too
 * coarse for this type once real content exists.
 */
export interface CriticalThinkingContentData {
  leniencyLevel: LeniencyLevel;
  totalScore: number;
}
