import type { PracticalKindValue } from '../constants/practical.constant.js';
import type { StaticRubricCriterion } from '../constants/grading-rubric.constant.js';

/**
 * Descriptive item content — lives in `ModelAnswer.modelText` (keyed by the question's id).
 * `question`/`aiExplanationText` are shared `Question`/`QuestionDraft` columns; `modelAnswerText`
 * here is the dedicated answer key the AI grading pipeline compares a student's answer against.
 * No per-item leniency pick anymore — `LeniencyLevel`/`DescriptiveGradingBands` were removed; the
 * 5-level scoring scale is global and fixed. Criteria/weights are per-question — see `rubric`.
 * The optional context block lives in `ContextBlock`/`ContextBlockImage` — shared across every
 * item type, not just this one — see `PracticeItemContext`.
 */
export interface DescriptiveContentData {
  modelAnswerText: string;
  /** How many sub-questions the item has — the number of entries in `ModelAnswer.modelText`.
   *  Only set when there is more than one; `modelAnswerText` then holds every part's model answer,
   *  labelled "Question 1: …", so the answer (written the same way) is graded part by part. */
  subQuestionCount?: number;
  /** One model answer per sub-question, in order — `GradingService` grades each sub-question
   *  against its own entry here with its own AI call, rather than the whole answer against the
   *  `modelAnswerText` label-joined blob in one call. Only set alongside `subQuestionCount`. */
  modelAnswerParts?: string[];
  /** Per sub-question, the diagram kind the student draws (`///(1:CLASS)` in the question text), or
   *  `null` for a written part. Grader-side only, set alongside `subQuestionCount` and only when at
   *  least one part is drawn; that part's `modelAnswerParts` entry is draw.io XML. */
  partKinds?: (PracticalKindValue | null)[];
  /** Per-question override of `DESCRIPTIVE_RUBRIC`'s criteria/weights — absent/`undefined` means
   *  "use the live default at read/grade time" (`ModelAnswer.rubric`). When present, every
   *  criterion is complete and weights sum to exactly 100 (`isRubricValid`), enforced client-side
   *  and again server-side in `buildQuestionChildRows`. */
  rubric?: StaticRubricCriterion[];
}

/**
 * Critical Thinking item content — same shape and grading path as `DescriptiveContentData` (AI
 * rubric scoring against `modelAnswerText`, fixed scoring scale, no per-item leniency). Worth an
 * admin-adjustable `Question.criticalThinkingScore` instead of Descriptive's fixed 30 points,
 * matching `Pebble_Question_Bank.xlsx`'s `{40, 60, 80, 100}` tiers (`CRITICAL_THINKING_SCORE_TIERS`
 * in @topsprep/types) — a dedicated column, not JSON content.
 */
export interface CriticalThinkingContentData {
  modelAnswerText: string;
  /** How many sub-questions the item has — the number of entries in `ModelAnswer.modelText`.
   *  Only set when there is more than one; `modelAnswerText` then holds every part's model answer,
   *  labelled "Question 1: …", so the answer (written the same way) is graded part by part. Same
   *  convention as `DescriptiveContentData.subQuestionCount`. */
  subQuestionCount?: number;
  /** Same convention as `DescriptiveContentData.modelAnswerParts` — one model answer per
   *  sub-question, graded against it with its own AI call. */
  modelAnswerParts?: string[];
  /** Per sub-question, the diagram kind the student draws (`///(1:CLASS)` in the question text), or
   *  `null` for a written part. Grader-side only, set alongside `subQuestionCount` and only when at
   *  least one part is drawn; that part's `modelAnswerParts` entry is draw.io XML. */
  partKinds?: (PracticalKindValue | null)[];
  /** Same convention as `DescriptiveContentData.rubric` — never set for a practical (diagram/code)
   *  Critical Thinking item, which grades against `DIAGRAM_RUBRIC`/`CODE_RUBRIC` instead. */
  rubric?: StaticRubricCriterion[];
}
