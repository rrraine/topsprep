import type { LeniencyLevel, RubricQualityLevel } from '@topsprep/types';

/** One rubric row handed to the AI — the per-level wording is what it grades against. */
export interface AiRubricCriterion {
  id: string;
  label: string;
  levels: Record<RubricQualityLevel, string>;
}

/**
 * Rubric grading request (Description, Case Analysis, UML/Diagram, and Coding's quality share).
 * `studentAnswer` is untrusted — the prompt fences it off as data. Built only from this app's own
 * authored item (design rule #2).
 */
export interface RubricGradingRequest {
  /** Shown to the model as context, e.g. "Description", "Case Analysis", "UML/Diagram", "Coding". */
  itemKind: string;
  question: string;
  scenario: string | null;
  /** The reference the answer is compared against — Description's `explanation`, a Performance
   *  `modelAnswer`, or (Coding) the question's own spec. */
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

/** Written short-answer AI fallback — which of the authored concepts the answer expresses. */
export interface ConceptCheckRequest {
  question: string;
  referenceAnswer: string;
  concepts: Array<{ id: number; label: string }>;
  studentAnswer: string;
}

export interface ConceptCheckResult {
  succeeded: boolean;
  presentConceptIds: number[];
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
