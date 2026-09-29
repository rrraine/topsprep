import type { CodingContentData } from './coding-item.interface.js';
import type { DescriptionContentData } from './description-item.interface.js';
import type { PracticeMcqOption } from './practice-session.interface.js';
import type { ShortAnswerContentData } from './short-answer-item.interface.js';

// Single source of truth for the valid `type`/`difficulty`/`status` values — every backend DTO
// that validates one of these against a literal list (`@IsIn`) imports the array itself rather
// than hardcoding its own copy. A hardcoded copy has already drifted out of sync once (a new
// `ContentBankItemType` member silently couldn't be filtered/requested on two admin/student
// routes) — importing the array can't drift, though it still needs a new member added by hand.
export const CONTENT_BANK_ITEM_TYPES = [
  'multiple-choice',
  'short-answer',
  'description',
  'coding',
  'diagramming',
] as const;
export type ContentBankItemType = (typeof CONTENT_BANK_ITEM_TYPES)[number];

export const CONTENT_BANK_DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
export type ContentBankDifficulty = (typeof CONTENT_BANK_DIFFICULTIES)[number];

export const CONTENT_BANK_STATUSES = ['published', 'draft', 'under-review'] as const;
export type ContentBankStatus = (typeof CONTENT_BANK_STATUSES)[number];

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

/** Grading rubric for diagramming items only — every other type has its own dedicated scoring
 *  (binary, alias/concept matching, leniency bands, or Judge0 + weighted quality review). */
export interface ContentBankRubric {
  gradingLevel: ContentBankGradingLevel;
  maxPoints: number;
  criteria: ContentBankRubricCriterion[];
}

/**
 * Payload for authoring a new Content Bank item. `question`/`explanation` are common to every
 * item type (dedicated `PracticeItem`/`ItemDraft` columns); everything else is type-specific,
 * matching `PracticeItem.contentData`/`ItemDraft.contentData`: `options`/`correctAnswer` for
 * multiple-choice, `shortAnswer` for short-answer, `description` for description, `coding` for
 * coding, `modelAnswer`/`rubric` for diagramming.
 */
export interface CreateContentBankItemInput {
  question: string;
  topic: string;
  type: ContentBankItemType;
  difficulty: ContentBankDifficulty;
  status: ContentBankStatus;
  /** For description items, this doubles as the model answer the (not-yet-built) AI grading
   * pipeline compares a student's answer against. Supplementary context for every other type. */
  explanation: string;
  /** multiple-choice only — up to 6 entries, matches `PracticeMcqOption`'s `{ id, text }` shape. */
  options?: PracticeMcqOption[];
  /** multiple-choice only — the id of the correct entry in `options`. Binary scoring: a submitted
   * answer earns the item's full points only on an exact match, otherwise zero (no partial
   * credit). Always worth a fixed 5 points — there is no per-item override. */
  correctAnswer?: string;
  /** short-answer only — Identification or Written, worth a fixed 10 points either way (scored by
   * requiredCount/alias/concept matching rather than this flat amount — see
   * `ShortAnswerContentData`). */
  shortAnswer?: ShortAnswerContentData;
  /** description only — worth a fixed 30 points, weight-scored by AI against `explanation`
   * (used as the model answer) at the chosen leniency level. See `DescriptionContentData`. */
  description?: DescriptionContentData;
  /** coding only — Judge0 test cases + a (not-yet-built) weighted AI quality review, worth an
   * admin-set 40–100 points per item rather than a fixed amount. See `CodingContentData`. */
  coding?: CodingContentData;
  /** diagramming only. */
  modelAnswer?: string;
  /** diagramming only. */
  rubric?: ContentBankRubric;
}
