import type {
  CriticalThinkingContentData,
  DescriptiveContentData,
} from './description-item.interface.js';
import type { PracticalKindValue } from '../constants/practical.constant.js';
import type { PracticeItemContext } from './practice-item-context.interface.js';
import type { ShortAnswerContentData } from './short-answer-item.interface.js';

// Single source of truth for the valid `type`/`status` values — every backend DTO that validates
// one of these against a literal list (`@IsIn`) imports the array itself rather than hardcoding
// its own copy. Matches `Pebble_Question_Bank.xlsx`'s `question_type` table (`'critical-thinking'`
// is new; kept as `'description'` rather than renaming to `'descriptive'` to match the bank's own
// name, since that string is matched on throughout the already-built Content Bank/practice UI —
// the Prisma-level `DESCRIPTIVE` rename doesn't need to ripple here, only `schema.prisma` did).
// `'performance'` (Coding/UML-Diagram/Case-Analysis) is cut — a deliberate scope reduction, not an
// oversight; `execution/` (Judge0) and draw.io have no backing item type until/unless revisited.
// `difficulty` is likewise gone (dropped from `Question`/`QuestionDraft` entirely).
export const CONTENT_BANK_ITEM_TYPES = [
  'multiple-choice',
  'short-answer',
  'description',
  'critical-thinking',
] as const;
export type ContentBankItemType = (typeof CONTENT_BANK_ITEM_TYPES)[number];

export const CONTENT_BANK_STATUSES = ['published', 'draft', 'under-review'] as const;
export type ContentBankStatus = (typeof CONTENT_BANK_STATUSES)[number];

/** Columns the Content Bank list can be sorted by (`status` can't: it's derived from two tables). */
export const CONTENT_BANK_SORT_FIELDS = ['updated', 'question', 'topic', 'type'] as const;
export type ContentBankSortField = (typeof CONTENT_BANK_SORT_FIELDS)[number];

/** A table column and the direction the Content Bank is sorted in. */
export interface ContentBankSort {
  columnId: string;
  direction: 'asc' | 'desc';
}

/** One row of the Content Bank table — an authored practice item awaiting/under management. */
export interface ContentBankItem {
  id: string;
  question: string;
  /** The optional context block shown above `question` — any item type may carry one. */
  context?: PracticeItemContext | null;
  topic: string;
  type: ContentBankItemType;
  status: ContentBankStatus;
  /** Set for a Practical Playground (diagram/code) item; absent for every other item. */
  practicalKind?: PracticalKindValue;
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
 * Payload for authoring a new Content Bank item. `question`/`context` are common to every item
 * type (dedicated `Question` columns); everything else is type-specific, matching
 * `MCQOption`/`ModelAnswer`: `options`/`correctAnswer` for multiple-choice, `shortAnswer` for
 * short-answer, `description` for description, `criticalThinking` for critical-thinking (which
 * also sets `criticalThinkingScore`, a dedicated column rather than JSON content).
 */
export interface CreateContentBankItemInput {
  question: string;
  /** Optional context block shown above `question` — any item type may set one (see
   *  `PracticeItemContext`). */
  context?: PracticeItemContext | null;
  /** CSV/XLSX import only — a short id the importing admin assigns to this row in their own file
   *  (a row number is enough). Re-importing the same key, by the same admin, updates that same
   *  question's content in place instead of creating a duplicate; its publish status is never
   *  touched by the update. A blank/omitted key always creates a new question. Ignored outside
   *  bulk import (the Add Question modal never sets it). */
  importKey?: string;
  /** Display name of the chosen Topic — always sent (used for the Admin table's optimistic row
   *  and as the CSV importer's only way to specify a topic, since a flat CSV row has no id to
   *  reference). Resolved by exact name match server-side unless `topicId` is also given. */
  topic: string;
  /** The chosen Topic's real id, from the Domain → Section → Subsection → Topic cascading
   *  selector — set by the Add Question modal, not by CSV import. Preferred over `topic` for
   *  resolution server-side: a couple of Topic names repeat across different Subsections (e.g.
   *  "Requirements Management"), so name-matching alone is ambiguous for those. */
  topicId?: string;
  type: ContentBankItemType;
  status: ContentBankStatus;
  /** The AI-generated explanation shown to a student after answering — `Question.aiExplanationText`. */
  aiExplanationText: string;
  /** multiple-choice only — up to 6 plain-text choices. */
  options?: string[];
  /** multiple-choice only — the exact text of the correct entry in `options`. Binary scoring: a
   * submitted answer earns the item's full points only on an exact match, otherwise zero (no
   * partial credit). Always worth a fixed 5 points — there is no per-item override. */
  correctAnswer?: string;
  /** short-answer only — Identification style, worth a fixed 10 points (deterministic positional
   * exact-match scoring against `answers`, no AI, no fuzzy/alias matching — see
   * `ShortAnswerContentData`). */
  shortAnswer?: ShortAnswerContentData;
  /** description only — worth a fixed 30 points, AI-graded against the stored model answer to one
   * fixed standard (no per-item leniency pick — see `DescriptiveContentData`). */
  description?: DescriptiveContentData;
  /** critical-thinking only — same AI-grading path as description. See
   * `CriticalThinkingContentData`. */
  criticalThinking?: CriticalThinkingContentData;
  /** critical-thinking only — admin-adjustable, one of {40,60,80,100} —
   * `Question.criticalThinkingScore`, a dedicated column rather than JSON content. */
  criticalThinkingScore?: number;
  /** critical-thinking only — set for a Practical Playground (diagram/code) item. */
  practicalKind?: PracticalKindValue;
  /** critical-thinking only — the model diagram's draw.io XML for a diagram item. */
  modelDiagramXml?: string;
}

/** An item's type-specific body as stored, with every answer key (Admin only, never students). */
export type ContentBankItemContent =
  | { type: 'multiple-choice'; options: string[]; answer: string }
  | { type: 'short-answer'; shortAnswer: ShortAnswerContentData }
  | { type: 'description'; description: DescriptiveContentData }
  | {
      type: 'critical-thinking';
      criticalThinking: CriticalThinkingContentData;
      criticalThinkingScore: number;
      practicalKind?: PracticalKindValue;
      modelDiagramXml?: string;
    };

/**
 * One Content Bank item in full, for the Admin "View question" modal: the question, its answer key
 * and explanation, where it sits in the syllabus, who added it, and what this admin may do with it
 * right now (status moves, delete) together with the reason when something isn't allowed.
 */
export interface ContentBankItemDetail {
  id: string;
  question: string;
  /** The context block shown above `question`, or `null` when it has none. */
  context: PracticeItemContext | null;
  explanation: string;
  type: ContentBankItemType;
  status: ContentBankStatus;
  /** Points the item is worth (fixed per type). */
  points: number;
  topic: { id: string; code: string; name: string };
  /** Syllabus Domain code, e.g. `M2`. */
  moduleCode: string;
  /** ISO 8601. */
  createdAt: string;
  /** ISO 8601. */
  lastUpdated: string;
  content: ContentBankItemContent;
  /** `null` when the question can be edited from the Content Bank (published ones), otherwise
   *  why not and where to edit it instead. */
  editBlockedReason: string | null;
  /** Statuses the viewing admin may move this item to now, empty when none. */
  allowedStatuses: ContentBankStatus[];
  /** Why a move the admin might expect isn't offered (e.g. their own submission), else `null`. */
  statusNote: string | null;
  /** `null` when the item can be deleted, otherwise why it can't. */
  deleteBlockedReason: string | null;
}

/** Body of `PATCH /admin/content-bank/items/:id/status`. */
export interface UpdateContentBankItemStatusRequest {
  status: ContentBankStatus;
}

/**
 * Result of a status change. `id` is stable across the move — publishing a draft attaches a
 * `QuestionItem` marker to the same `Question` row rather than creating a new one.
 */
export interface UpdateContentBankItemStatusResponse {
  id: string;
  status: ContentBankStatus;
}

/** Most questions one bulk status change or bulk delete accepts. */
export const CONTENT_BANK_BULK_MAX_IDS = 100;

/** Body of `POST /admin/content-bank/items/bulk-status`. */
export interface BulkUpdateContentBankStatusRequest {
  ids: string[];
  status: ContentBankStatus;
}

/** Body of `POST /admin/content-bank/items/bulk-delete`. */
export interface BulkDeleteContentBankItemsRequest {
  ids: string[];
}

/**
 * Outcome of a bulk action. Each question is handled on its own with the same rules as a single
 * change, so one that isn't allowed (e.g. a published question can't move back) is listed in
 * `failed` with the reason and doesn't stop the rest.
 */
export interface BulkContentBankResponse {
  succeeded: number;
  failed: { id: string; message: string }[];
}

/** Body of `POST /admin/content-bank/items/import` — one CSV import, created as one batch. */
export interface ImportContentBankItemsRequest {
  items: CreateContentBankItemInput[];
}

/** Outcome of a CSV import: how many rows were added, how many matched an `importKey` and were
 *  updated in place, and which ones failed (1-based row numbers). */
export interface ImportContentBankItemsResponse {
  created: number;
  updated: number;
  failed: { row: number; message: string }[];
}
