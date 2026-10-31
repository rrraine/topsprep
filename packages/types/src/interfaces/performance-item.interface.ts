import type { CodingContentData } from './coding-item.interface.js';

/**
 * The official TOPCIT question bank's three Performance sub-formats (its "Performance Type"
 * column) — Coding is graded automatically (Judge0 test cases, see `CodingContentData`); UML/
 * Diagram is AI-graded against the static `DIAGRAMMING_RUBRIC` (see `DiagramContentData`); Case
 * Analysis is scored against its own admin-authored rubric (see `RubricPerformanceContentData`).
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

/** Admin-authored grading rubric for Case Analysis — Coding (Judge0 + `PROGRAMMING_RUBRIC`) and
 *  UML/Diagram (`DIAGRAMMING_RUBRIC`) use static system-wide rubrics instead. */
export interface ContentBankRubric {
  gradingLevel: ContentBankGradingLevel;
  maxPoints: number;
  criteria: ContentBankRubricCriterion[];
}

/** File formats an admin may upload as a UML/Diagram reference diagram — never PDF/DOCX/images,
 *  since the grader needs diagram text it can read (draw.io XML is condensed to Mermaid). */
export type ReferenceDiagramFormat = 'drawio' | 'mermaid';

/** The admin-uploaded reference diagram, stored inline as text (there's no file storage). */
export interface ReferenceDiagram {
  format: ReferenceDiagramFormat;
  /** Original upload name, shown back in the Add/Edit Question modal. */
  fileName: string;
  /** Raw draw.io XML or Mermaid source. */
  content: string;
}

/**
 * UML/Diagram content — graded like Descriptive: the item's shared `explanation` column doubles
 * as the model answer, sent alongside `referenceDiagram` to the AI, which scores the student's
 * diagram against the static `DIAGRAMMING_RUBRIC` resolved to `totalScore`. The reference diagram
 * never leaves the server for students — distinct from the shared `PracticeItem.context`
 * (`PracticeItemContext`'s `'image'` variant), which an item of any type can carry and which the
 * student does see, e.g. a UML diagram shown as the question's own input material.
 */
export interface DiagramContentData {
  subtype: 'UML_DIAGRAM';
  referenceDiagram: ReferenceDiagram;
  /** Admin-set, `MIN_CODING_TOTAL_SCORE`–`MAX_CODING_TOTAL_SCORE` (40–100), same as Coding. */
  totalScore: number;
}

/**
 * Case Analysis — an open-ended constructed response, AI-assessed against a model answer and the
 * item's own rubric, unlike Coding's automatic Judge0 grading.
 */
export interface RubricPerformanceContentData {
  subtype: 'CASE_ANALYSIS';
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
export type PerformanceContentData =
  CodingContentData | DiagramContentData | RubricPerformanceContentData;
