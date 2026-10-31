import type {
  CriticalThinkingContentData,
  DescriptionContentData,
} from './description-item.interface.js';
import type { PerformanceContentData, PerformanceSubtype } from './performance-item.interface.js';
import type { PracticeItemContext } from './practice-item-context.interface.js';
import type { PracticeMcqOption } from './practice-session.interface.js';
import type { ShortAnswerContentData } from './short-answer-item.interface.js';

// Single source of truth for the valid `type`/`difficulty`/`status` values — every backend DTO
// that validates one of these against a literal list (`@IsIn`) imports the array itself rather
// than hardcoding its own copy. A hardcoded copy has already drifted out of sync once (a new
// `ContentBankItemType` member silently couldn't be filtered/requested on two admin/student
// routes) — importing the array can't drift, though it still needs a new member added by hand.
// Matches `Pebble_Question_Bank.xlsx`'s `question_type` table (`'critical-thinking'` is new;
// kept as `'description'` rather than renaming to `'descriptive'` to match the bank's own name,
// since that string is matched on throughout the already-built Content Bank/practice UI — the
// Prisma-level `DESCRIPTIVE` rename doesn't need to ripple here, only `schema.prisma` did).
// `coding`/`diagramming` used to be separate flat types here; both are `performance` subtypes
// now (see `PerformanceSubtype`) — that bank is partial and doesn't cover Performance at all.
export const CONTENT_BANK_ITEM_TYPES = [
  'multiple-choice',
  'short-answer',
  'description',
  'critical-thinking',
  'performance',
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
  /** The optional context block shown above `question` — any item type may carry one. */
  context?: PracticeItemContext | null;
  topic: string;
  type: ContentBankItemType;
  /** `type === 'performance'` only — which of Coding/UML-Diagram/Case-Analysis this item is. */
  performanceSubtype?: PerformanceSubtype;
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

/**
 * Payload for authoring a new Content Bank item. `question`/`explanation`/`context` are common
 * to every item type (dedicated `PracticeItem`/`ItemDraft` columns); everything else is
 * type-specific, matching `PracticeItem.contentData`/`ItemDraft.contentData`: `options`/
 * `correctAnswer` for multiple-choice, `shortAnswer` for short-answer, `description` for
 * description, `criticalThinking` for critical-thinking, `performance` for performance
 * (discriminated by `performance.subtype` — Coding, UML/Diagram, Case Analysis).
 */
export interface CreateContentBankItemInput {
  question: string;
  /** Optional context block shown above `question` — any item type may set one (see
   *  `PracticeItemContext`; replaces the old per-type `scenario` field). */
  context?: PracticeItemContext | null;
  /** Display name of the chosen Topic — always sent (used for the Admin table's optimistic row
   *  and as the CSV importer's only way to specify a topic, since a flat CSV row has no id to
   *  reference). Resolved by exact name match server-side unless `topicId` is also given. */
  topic: string;
  /** The chosen Topic's real id, from the Domain → Section → Subsection → Topic cascading
   *  selector (`Domain`, renamed from `Area` — see `schema.prisma`) — set by the Add Question
   *  modal, not by CSV import. Preferred over `topic` for resolution server-side: a couple of
   *  Topic names repeat across different Subsections (e.g. "Requirements Management"), so
   *  name-matching alone is ambiguous for those. */
  topicId?: string;
  /** The chosen Subtopic's id, if any — descriptive only (see `PracticeItem.subtopicId`'s doc
   *  comment in schema.prisma). Not resolved by name; CSV import can't set this. */
  subtopicId?: string;
  type: ContentBankItemType;
  difficulty: ContentBankDifficulty;
  status: ContentBankStatus;
  /** For description/critical-thinking items, this doubles as the model answer the (not-yet-
   * built) AI grading pipeline compares a student's answer against. Supplementary context for
   * every other type. */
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
  /** critical-thinking only — same leniency-band grading as description, but worth an
   * admin-adjustable 40–100 points instead of a fixed amount (no rubric yet — deferred). See
   * `CriticalThinkingContentData`. */
  criticalThinking?: CriticalThinkingContentData;
  /** performance only — Coding (Judge0 test cases + a not-yet-built weighted AI quality review,
   * worth an admin-set 40–100 points) or UML/Diagram or Case Analysis (rubric-graded). See
   * `PerformanceContentData`. */
  performance?: PerformanceContentData;
}
