import type {
  ContentBankDifficulty,
  ContentBankItemContent,
  ContentBankItemOrigin,
  ContentBankItemType,
} from './content-bank-item.interface.js';
import type { PerformanceSubtype } from './performance-item.interface.js';

/**
 * Where a not-yet-published question is. `rejected` is new: a reviewer sent it back to its author
 * with a reason, and it stays there until the author fixes it and sends it for review again.
 */
export type ReviewQueueStatus = 'draft' | 'under-review' | 'rejected';

/** Someone named in the queue. `null` in a `submittedBy` means the AI generator wrote it. */
export interface ReviewPerson {
  id: string;
  name: string;
  /** True when this is the person viewing, so the UI can say "you". */
  isYou: boolean;
}

/** Why and by whom a question was sent back. */
export interface ReviewRejection {
  reason: string;
  by: ReviewPerson;
  /** ISO timestamp. */
  at: string;
}

/** Whether the viewer may do something, and why not when they can't. Decided by the server. */
export interface ReviewActionPermission {
  allowed: boolean;
  reason: string | null;
}

/** One question in the Review queue, in full, with what the viewer may do with it. */
export interface ReviewQueueItem {
  id: string;
  question: string;
  explanation: string;
  type: ContentBankItemType;
  performanceSubtype?: PerformanceSubtype;
  difficulty: ContentBankDifficulty;
  origin: ContentBankItemOrigin;
  points: number;
  topic: { id: string; code: string; name: string };
  moduleCode: string;
  status: ReviewQueueStatus;
  /** The author, or `null` for a question from the AI generator. */
  submittedBy: ReviewPerson | null;
  /** Whoever last changed the content. They can't approve it: someone else has to check it. */
  lastEditedBy: ReviewPerson | null;
  submittedAt: string;
  updatedAt: string;
  rejection: ReviewRejection | null;
  content: ContentBankItemContent;
  actions: {
    /** Under review → Published. Never the author or the last editor. */
    approve: ReviewActionPermission;
    /** Under review → Rejected, with a reason. Never the author. */
    reject: ReviewActionPermission;
    /** Change the content. Not once published. */
    edit: ReviewActionPermission;
    /** Draft or Rejected → Under review. The author, or anyone for an AI-generated question. */
    submit: ReviewActionPermission;
  };
}

/**
 * The queue's three lists: questions waiting for someone else's review, the viewer's own
 * questions in any status, and every rejected question still waiting for its author.
 */
export type ReviewQueueView = 'to-review' | 'mine' | 'rejected';

export interface ReviewQueueListResponse {
  items: ReviewQueueItem[];
  counts: Record<ReviewQueueView, number>;
}

export interface RejectReviewItemRequest {
  /** Shown to the author so they can fix the question. */
  reason: string;
}

/** Longest and shortest rejection reason accepted. */
export const REJECTION_REASON_MIN_LENGTH = 10;
export const REJECTION_REASON_MAX_LENGTH = 1000;

/** Everything that can happen to a question, as logged in the question bank's activity history. */
export const QUESTION_BANK_ACTIVITY_KINDS = [
  'added',
  'imported',
  'edited',
  'submitted',
  'approved',
  'rejected',
  'moved-to-draft',
  'deleted',
] as const;
export type QuestionBankActivityKind = (typeof QUESTION_BANK_ACTIVITY_KINDS)[number];

/** One line of the activity history. Keeps the question's text, so a deleted one still reads. */
export interface QuestionBankActivityEvent {
  id: string;
  kind: QuestionBankActivityKind;
  actor: ReviewPerson;
  /** Short quote of the question, or `null` for an import (see `count`). */
  questionExcerpt: string | null;
  topicName: string | null;
  /** How many questions the event covers: 1, or the row count for an import. */
  count: number;
  /** The rejection reason, for `rejected`. */
  reason: string | null;
  /** True when the question belongs to the viewer (they submitted it). */
  aboutYourQuestion: boolean;
  occurredAt: string;
}

/** This week's activity in numbers. The week runs Monday to Sunday, Asia/Manila. */
export interface QuestionBankActivitySummary {
  /** ISO dates (yyyy-mm-dd) of the week's Monday and Sunday. */
  weekStart: string;
  weekEnd: string;
  /** Questions per kind of event (an import of 12 counts 12). */
  counts: Record<QuestionBankActivityKind, number>;
  /** Who did what this week, busiest first. */
  people: {
    person: ReviewPerson;
    added: number;
    approved: number;
    rejected: number;
    edited: number;
  }[];
}

export interface QuestionBankActivityQuery {
  kind?: QuestionBankActivityKind;
  actorId?: string;
  /** Only events about the viewer's own questions. */
  mine?: boolean;
  cursor?: string | null;
  limit?: number;
}

export interface QuestionBankActivityPage {
  items: QuestionBankActivityEvent[];
  /** Pass back as `cursor` for the next page; `null` when there are no more. */
  nextCursor: string | null;
}
