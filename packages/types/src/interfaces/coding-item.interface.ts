import type { CodeTestCase } from './code-execution.interface.js';
import type { LeniencyLevel } from './description-item.interface.js';

/**
 * One of the three `PerformanceContentData` subtypes (see `performance-item.interface.ts`) —
 * lives in `PracticeItem.contentData`/`ItemDraft.contentData` for `ItemType.PERFORMANCE` items
 * with `subtype: 'CODING'`. `question`/`explanation`/`context` are the shared columns; unlike
 * Descriptive, `explanation` here is supplementary context, not a model answer — Judge0 grades
 * directly against `testCases`, no reference solution needed. `totalScore` is admin-set per item
 * (`MIN_CODING_TOTAL_SCORE`–`MAX_CODING_TOTAL_SCORE`), unlike MCQ/short-answer's fixed amounts,
 * since a Performance task's weight varies by how substantial the task is.
 */
export interface CodingContentData {
  subtype: 'CODING';
  /** Exactly `CODING_TEST_CASE_COUNT` entries — enforced by the authoring UI's upload checker,
   *  not this type. */
  testCases: CodeTestCase[];
  totalScore: number;
  /** Leniency the AI applies to the `PROGRAMMING_RUBRIC` share of the score. Optional so items
   *  authored before it existed still parse — absent means `'standard'`. */
  leniencyLevel?: LeniencyLevel;
}
