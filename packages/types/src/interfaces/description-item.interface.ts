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
 * Description item content — lives in `PracticeItem.contentData`/`ItemDraft.contentData`.
 * `question`/`explanation` are the shared columns (every item type has both); `explanation`
 * additionally doubles as the model answer the (not-yet-built) AI grading pipeline compares a
 * student's answer against.
 */
export interface DescriptionContentData {
  /** Optional context paragraph shown above the question. */
  scenario: string | null;
  leniencyLevel: LeniencyLevel;
}
