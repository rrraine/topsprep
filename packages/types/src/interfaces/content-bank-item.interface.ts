import type { DescriptionContentData } from './description-item.interface.js';
import type { PerformanceContentData, PerformanceSubtype } from './performance-item.interface.js';
import type { PracticeMcqOption } from './practice-session.interface.js';
import type { ShortAnswerContentData } from './short-answer-item.interface.js';

// Single source of truth for the valid `type`/`difficulty`/`status` values — every backend DTO
// that validates one of these against a literal list (`@IsIn`) imports the array itself rather
// than hardcoding its own copy. A hardcoded copy has already drifted out of sync once (a new
// `ContentBankItemType` member silently couldn't be filtered/requested on two admin/student
// routes) — importing the array can't drift, though it still needs a new member added by hand.
// Matches the official TOPCIT question bank's four Question Type values exactly — `coding` and
// `diagramming` used to be separate flat types here; both are `performance` subtypes now (see
// `PerformanceSubtype`).
export const CONTENT_BANK_ITEM_TYPES = [
  'multiple-choice',
  'short-answer',
  'description',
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
 * Payload for authoring a new Content Bank item. `question`/`explanation` are common to every
 * item type (dedicated `PracticeItem`/`ItemDraft` columns); everything else is type-specific,
 * matching `PracticeItem.contentData`/`ItemDraft.contentData`: `options`/`correctAnswer` for
 * multiple-choice, `shortAnswer` for short-answer, `description` for description, `performance`
 * for performance (discriminated by `performance.subtype` — Coding, UML/Diagram, Case Analysis).
 */
export interface CreateContentBankItemInput {
  question: string;
  /** Display name of the chosen Topic — always sent (used for the Admin table's optimistic row
   *  and as the CSV importer's only way to specify a topic, since a flat CSV row has no id to
   *  reference). Resolved by exact name match server-side unless `topicId` is also given. */
  topic: string;
  /** The chosen Topic's real id, from the Area → Section → Subsection → Topic cascading
   *  selector — set by the Add Question modal, not by CSV import. Preferred over `topic` for
   *  resolution server-side: a couple of Topic names repeat across different Subsections (e.g.
   *  "Requirements Management"), so name-matching alone is ambiguous for those. */
  topicId?: string;
  /** The chosen Subtopic's id, if any — descriptive only (see `PracticeItem.subtopicId`'s doc
   *  comment in schema.prisma). Not resolved by name; CSV import can't set this. */
  subtopicId?: string;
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
  /** performance only — Coding (Judge0 test cases + a not-yet-built weighted AI quality review,
   * worth an admin-set 40–100 points) or UML/Diagram or Case Analysis (rubric-graded). See
   * `PerformanceContentData`. */
  performance?: PerformanceContentData;
  /** The author's own declaration that AI wrote or helped write this question ("Made with AI" in
   *  Add Question, the `origin` CSV column). Omitted means human-authored. It's a label telling
   *  reviewers to check carefully, not a security control: every question still needs a second
   *  person's approval to go live, however it was written. */
  origin?: ContentBankItemOrigin;
}

/** Where an item came from — design rule #3: AI drafts can only go live through an approval. */
export type ContentBankItemOrigin = 'human-authored' | 'ai-drafted';

/** An item's type-specific body as stored, with every answer key (Admin only, never students). */
export type ContentBankItemContent =
  | { type: 'multiple-choice'; options: PracticeMcqOption[]; answer: string }
  | { type: 'short-answer'; shortAnswer: ShortAnswerContentData }
  | { type: 'description'; description: DescriptionContentData }
  | { type: 'performance'; performance: PerformanceContentData };

/**
 * One Content Bank item in full, for the Admin "View question" modal: the question, its answer key
 * and explanation, where it sits in the syllabus, who added it, and what this admin may do with it
 * right now (status moves, delete) together with the reason when something isn't allowed.
 */
export interface ContentBankItemDetail {
  id: string;
  question: string;
  explanation: string;
  type: ContentBankItemType;
  performanceSubtype?: PerformanceSubtype;
  difficulty: ContentBankDifficulty;
  status: ContentBankStatus;
  origin: ContentBankItemOrigin;
  /** Points the item is worth (fixed per type, admin-set for performance items). */
  points: number;
  topic: { code: string; name: string };
  /** Syllabus Area code, e.g. `M2`. */
  moduleCode: string;
  /** Display name of the admin who authored or submitted it, `null` if that account is gone. */
  createdBy: string | null;
  /** ISO 8601. */
  createdAt: string;
  /** ISO 8601. */
  lastUpdated: string;
  content: ContentBankItemContent;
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
 * Result of a status change. `id` changes when a draft is published: the approved draft becomes a
 * new live item, so the client should use this id from then on.
 */
export interface UpdateContentBankItemStatusResponse {
  id: string;
  status: ContentBankStatus;
}

/** Body of `POST /admin/content-bank/items/import` — one CSV import, created as one batch. */
export interface ImportContentBankItemsRequest {
  items: CreateContentBankItemInput[];
}

/** Outcome of a CSV import: how many rows were added and which ones failed (1-based row numbers). */
export interface ImportContentBankItemsResponse {
  created: number;
  failed: { row: number; message: string }[];
}
