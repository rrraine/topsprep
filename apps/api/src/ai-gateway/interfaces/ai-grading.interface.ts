import type { RubricQualityLevel } from '@topsprep/types';

/** One rubric row handed to the AI — the per-level wording is what it grades against. */
export interface AiRubricCriterion {
  id: string;
  label: string;
  levels: Record<RubricQualityLevel, string>;
}

/**
 * Rubric grading request (Description, Critical Thinking). `studentAnswer` is untrusted — the
 * prompt fences it off as data. Built only from this app's own authored item (design rule #2). No
 * per-item leniency pick — graded to one fixed standard (a redesigned rubric is deferred, see
 * `TO-RESOLVE.md`).
 */
export interface RubricGradingRequest {
  /** Shown to the model as context, e.g. "Description", "Critical Thinking". */
  itemKind: string;
  /** The item's own context block (if any) is folded into this by the caller — see
   *  `GradingService`'s `questionWithContext` — rather than carried as a separate field here, to
   *  avoid colliding with this interface's own grader-only `context` below. */
  question: string;
  /** The reference the answer is compared against — the stored model answer text. */
  modelAnswer: string | null;
  studentAnswer: string;
  criteria: AiRubricCriterion[];
  /** Extra grader-only evidence. */
  context?: string;
}

/** Why an AI grading call ended without a grade — lets logs and messages say what really
 *  happened instead of a blanket "AI is not available". */
export type AiFailureReason =
  /** The provider's quota ran out (per-minute limits are retried; daily ones are not). */
  | 'quota'
  /** The call took longer than the timeout. */
  | 'timeout'
  /** The provider errored or could not be reached. */
  | 'unavailable'
  /** The provider answered, but not with a usable grade. */
  | 'bad-response'
  /** No API key is configured. */
  | 'not-configured';

/** Per-criterion match percentage (0–100); mapped to a quality level by the caller, not the AI. */
export interface RubricGradingResult {
  succeeded: boolean;
  criteria: Array<{ id: string; matchPercent: number }>;
  feedback: string | null;
  /** Set when `succeeded` is false. */
  failure?: AiFailureReason;
}

/** One sub-question of a multi-part answer, graded in the same request as its siblings. */
export interface RubricPartRequest {
  /** 0-based position of the sub-question within the item. */
  index: number;
  modelAnswer: string | null;
  studentAnswer: string;
}

/**
 * A multi-part answer graded in ONE request (instead of one call per sub-question): the shared
 * question, rubric and context are sent once, plus each part's own answer. Fewer calls means less
 * quota used and fewer chances to fail.
 */
export interface RubricPartsGradingRequest {
  itemKind: string;
  /** The whole item's question text (context already folded in by the caller). */
  question: string;
  parts: RubricPartRequest[];
  criteria: AiRubricCriterion[];
  context?: string;
}

export interface RubricPartsGradingResult {
  succeeded: boolean;
  /** Parallel to the request's `parts` when `succeeded`. */
  parts: Array<{ criteria: Array<{ id: string; matchPercent: number }>; feedback: string | null }>;
  failure?: AiFailureReason;
}
