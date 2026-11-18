import type { TopcitModuleCode } from './student-dashboard.interface.js';

/** A code snippet shown under a pre-assessment question. */
export interface PreAssessmentCodeBlock {
  language: string;
  text: string;
}

/** A diagram drawn in the browser from Mermaid source. */
export interface PreAssessmentDiagram {
  type: 'mermaid';
  source: string;
}

/** One question as a student receives it — no answer key, no explanation. */
export interface PreAssessmentQuestion {
  id: string;
  domain: TopcitModuleCode;
  points: number;
  stem: string;
  code: PreAssessmentCodeBlock | null;
  diagram: PreAssessmentDiagram | null;
  /** Shuffled for this student. `id` is the option's original index as a string. */
  options: Array<{ id: string; text: string }>;
}

/** Points earned vs. possible in one domain. */
export interface PreAssessmentDomainScore {
  code: TopcitModuleCode;
  earned: number;
  possible: number;
}

/** A submitted pre-assessment, as stored and returned. */
export interface PreAssessmentResult {
  version: number;
  form: string;
  totalEarned: number;
  totalPossible: number;
  domains: PreAssessmentDomainScore[];
  submittedAt: string;
}

/** `GET /student/pre-assessment`. */
export type PreAssessmentView =
  | {
      status: 'not-started';
      version: number;
      form: string;
      /** True only outside production while any item is still pending review. */
      unreviewed: boolean;
      questions: PreAssessmentQuestion[];
    }
  | { status: 'completed'; result: PreAssessmentResult };

/** One answer in a submission. */
export interface PreAssessmentResponseInput {
  questionId: string;
  /** An option id from the GET payload, or `PRE_ASSESSMENT_IDK_CHOICE`. */
  choice: string;
  /** Time spent on the question in the page, in milliseconds. */
  timeMs: number;
}

/** `POST /student/pre-assessment` body. Skipped questions are simply absent. */
export interface SubmitPreAssessmentRequest {
  version: number;
  responses: PreAssessmentResponseInput[];
}

/** One question's graded outcome, as stored on the result row. `points`/`module`/`topicName` are
 *  the question's own static properties (not graded facts), carried along so the per-topic
 *  diagnostic-prior seeding (`progress-sync/topic-proximity.util.ts`) can match this response back
 *  to the real syllabus topic it tested without a second lookup against the question file. */
export interface GradedPreAssessmentResponse {
  questionId: string;
  /** The picked option's original index, `'idk'`, or `null` when skipped. */
  choice: number | 'idk' | null;
  timeMs: number;
  earned: number;
  points: number;
  module: TopcitModuleCode;
  /** The real syllabus `Topic.name` this question tests — see `PreAssessmentItem.topicName`. */
  topicName: string;
}

/** One question in the pre-assessment review, with the student's answer and the answer key. */
export interface PreAssessmentReviewQuestion {
  id: string;
  /** 1-based position in the order the student saw. */
  number: number;
  domain: TopcitModuleCode;
  points: number;
  earned: number;
  stem: string;
  code: PreAssessmentCodeBlock | null;
  diagram: PreAssessmentDiagram | null;
  /** In the order the student saw them. `id` is the option's original index as a string. */
  options: Array<{ id: string; text: string }>;
  correctOptionId: string;
  /** The option the student picked; `null` for "I don't know" or a skipped question. */
  chosenOptionId: string | null;
  outcome: 'correct' | 'wrong' | 'idk' | 'skipped';
  explanation: string;
}

/** `GET /student/pre-assessment/review` — 404 until the pre-assessment is taken. */
export interface PreAssessmentReview {
  result: PreAssessmentResult;
  /** Questions still in the current question file; one removed since is left out. */
  questions: PreAssessmentReviewQuestion[];
}

export type PreAssessmentErrorCode =
  | 'PRE_ASSESSMENT_VERSION_CHANGED'
  | 'PRE_ASSESSMENT_ALREADY_COMPLETED'
  | 'PRE_ASSESSMENT_NOT_REVIEWED';
