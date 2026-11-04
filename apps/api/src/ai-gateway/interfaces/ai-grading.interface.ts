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

/** Per-criterion match percentage (0–100); mapped to a quality level by the caller, not the AI. */
export interface RubricGradingResult {
  succeeded: boolean;
  criteria: Array<{ id: string; matchPercent: number; comment: string | null }>;
  feedback: string | null;
}

/** Study Roadmap "why this topic" line — self-referential inputs only (design rule #1). */
export interface RoadmapReasonRequest {
  topicName: string;
  areaName: string;
  estimatePercent: number;
  targetPercent: number;
  observationCount: number;
  daysUntilExam: number | null;
}
