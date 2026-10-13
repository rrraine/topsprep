import type { CodingContentData } from './coding-item.interface.js';

/**
 * The official TOPCIT question bank's three Performance sub-formats (its "Performance Type"
 * column) — Coding is graded automatically (Judge0 test cases, see `CodingContentData`); UML/
 * Diagram and Case Analysis are open-ended constructed responses scored against a rubric instead
 * (see `RubricPerformanceContentData`).
 */
export type PerformanceSubtype = 'CODING' | 'UML_DIAGRAM' | 'CASE_ANALYSIS';

/** Self-assessment strictness the AI applies when grading against a rubric. */
export type ContentBankGradingLevel = 'lenient' | 'standard' | 'strict';

/** One row of a rubric — a criterion scored across five performance levels. */
export interface ContentBankRubricCriterion {
  id: string;
  label: string;
  points: number;
  excellent: string;
  satisfactory: string;
  unsatisfactory: string;
  poor: string;
  incorrect: string;
}

/** Grading rubric for the two non-Coding Performance subtypes — Coding has its own dedicated
 *  scoring (Judge0 + weighted AI quality review) instead. */
export interface ContentBankRubric {
  gradingLevel: ContentBankGradingLevel;
  maxPoints: number;
  criteria: ContentBankRubricCriterion[];
}

/**
 * UML/Diagram and Case Analysis share this shape — an open-ended constructed response, self/AI-
 * assessed against a model answer and rubric, unlike Coding's automatic Judge0 grading.
 */
export interface RubricPerformanceContentData {
  subtype: 'UML_DIAGRAM' | 'CASE_ANALYSIS';
  /** Optional context paragraph shown above the question. */
  scenario: string | null;
  modelAnswer: string;
  rubric: ContentBankRubric;
}

/**
 * Performance (Question Type) content — lives in `PracticeItem.contentData`/
 * `ItemDraft.contentData` for `ItemType.PERFORMANCE`, discriminated by `subtype`. Matches the
 * official TOPCIT question bank's Question Type/Performance Type split exactly — `ItemType` used
 * to carry `CODING` and `DIAGRAM` as separate flat types; both are subtypes of one Performance
 * type now.
 */
export type PerformanceContentData = CodingContentData | RubricPerformanceContentData;
