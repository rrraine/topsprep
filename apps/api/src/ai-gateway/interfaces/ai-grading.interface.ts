import type { LeniencyLevel, RubricQualityLevel } from '@topsprep/types';

/** One rubric row handed to the AI — the per-level wording is what it grades against. */
export interface AiRubricCriterion {
  id: string;
  label: string;
  levels: Record<RubricQualityLevel, string>;
}

/**
 * Rubric grading request (Short Answer/Written, Description, Case Analysis, UML/Diagram, and
 * Coding's quality share). `studentAnswer` is untrusted — the prompt fences it off as data. Built
 * only from this app's own authored item (design rule #2).
 */
export interface RubricGradingRequest {
  /** Shown to the model as context, e.g. "Short Answer", "Description", "Case Analysis",
   *  "UML/Diagram", "Coding". */
  itemKind: string;
  /** The item's own context block (if any) is folded into this by the caller — see
   *  `GradingService`'s `questionWithContext` — rather than carried as a separate field here, to
   *  avoid colliding with this interface's own grader-only `context` below. */
  question: string;
  /** The reference the answer is compared against — `explanation` (Short Answer/Written,
   *  Description), a Performance `modelAnswer`, or (Coding) the question's own spec. */
  modelAnswer: string | null;
  studentAnswer: string;
  leniency: LeniencyLevel;
  criteria: AiRubricCriterion[];
  /** Extra grader-only evidence, e.g. Coding's Judge0 test-case summary. */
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

/** Mock Exam performance report narrative — the student's own results only (design rule #1). */
export interface MockExamReportRequest {
  projectedScore: number;
  readinessLabel: string;
  answeredCount: number;
  totalCount: number;
  subjects: Array<{ name: string; percent: number }>;
}
