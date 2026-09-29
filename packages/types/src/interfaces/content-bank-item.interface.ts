export type ContentBankItemType = 'multiple-choice' | 'coding' | 'short-answer' | 'diagramming';

export type ContentBankDifficulty = 'easy' | 'medium' | 'hard';

export type ContentBankStatus = 'published' | 'draft' | 'under-review';

/** One row of the Content Bank table — an authored practice item awaiting/under management. */
export interface ContentBankItem {
  id: string;
  question: string;
  topic: string;
  type: ContentBankItemType;
  difficulty: ContentBankDifficulty;
  status: ContentBankStatus;
  /** ISO 8601 timestamp of the item's last edit. */
  lastUpdated: string;
}

/** Paginated response shape for the Content Bank list endpoint. */
export interface ContentBankListResponse {
  items: ContentBankItem[];
  /** Total matching items on the backend, independent of how many `items` were returned. */
  total: number;
}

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

/** Grading rubric for coding/short-answer/diagramming items (not used by multiple-choice). */
export interface ContentBankRubric {
  gradingLevel: ContentBankGradingLevel;
  maxPoints: number;
  criteria: ContentBankRubricCriterion[];
}

/**
 * Payload for authoring a new Content Bank item. Shaped to match the JSONB `items` table the
 * `content-bank/` module owns — fields are a superset across item types; which ones apply depends
 * on `type`: `options`/`correctAnswer`/`maxPoints` for multiple-choice, `modelAnswer`/`rubric` for
 * coding/short-answer/diagramming.
 */
export interface CreateContentBankItemInput {
  question: string;
  /** Optional scenario or background shared by all item types. */
  context?: string;
  /** Optional admin-authored description distinct from the student-facing explanation. */
  description?: string;
  topic: string;
  type: ContentBankItemType;
  difficulty: ContentBankDifficulty;
  status: ContentBankStatus;
  explanation: string;
  /** multiple-choice only — one option per entry. */
  options?: string[];
  /** multiple-choice only. */
  correctAnswer?: string;
  /** multiple-choice only — points awarded automatically for the correct answer. */
  maxPoints?: number;
  /** coding / short-answer / diagramming only. */
  modelAnswer?: string;
  /** coding / short-answer / diagramming only. */
  rubric?: ContentBankRubric;
}
