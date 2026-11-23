import type { PracticalKindValue } from '../constants/practical.constant.js';
import type { PracticeItemContext } from './practice-item-context.interface.js';

// Note: Descriptive and Critical Thinking each get their own `type` here (reinstated
// 2026-11-06 — see `CLOSED_DECISIONS.md`) so the Zen/Study Area UI can label and color them
// apart from a real Short Answer item, but all three render through the same free-text template
// (see `toPracticeQuestion`/`toFreeTextAnswer` in apps/student/lib/practice-routing-api.ts and
// `ShortAnswerPractice` in `packages/ui`). The four `QuestionType`s are fixed — no
// Diagramming/Programming item type is coming, so those variants (and `CodeTestCase`'s import
// here) were removed rather than kept as unreachable scaffolding.
export type PracticeQuestionType =
  'mcq' | 'short-answer' | 'description' | 'critical-thinking' | 'diagram' | 'code';

/** Student's own self-rating for a question — distinct from the knowledge-tracing mastery
 *  estimate; this is a self-report tag, never compared across students (design rule #1). */
export type PracticeSelfAssessment = 'learning' | 'reviewing' | 'mastered';

/** One entry in a Practice/Zen session's question-nav sidebar — enough to render its numbered
 *  button and item-type dot without loading the full question payload. */
export interface PracticeQuestionNavItem {
  id: string;
  type: PracticeQuestionType;
}

export interface PracticeReviewer {
  name: string;
  subtitle: string;
  /** Avatar initials shown in the Teacher-Reviewed badge, e.g. "PC". */
  initials: string;
}

/**
 * Fields shared by every Study Area/Zen Mode question type — topic/New-topic tagging and the
 * Teacher-Reviewed feedback metadata. Unlike Mock Exam (design rule #5), Practice/Zen reveals
 * feedback per item. `reviewer` is set only when `isTeacherReviewed` is true.
 */
export interface PracticeQuestionMeta {
  id: string;
  topic: string;
  /** Drives the header's "New" badge and the "Recommended for new topics" reveal-answer hint. */
  isNewTopic: boolean;
  isTeacherReviewed: boolean;
  reviewer: PracticeReviewer | null;
  /** The "Example"/context block shown above the prompt (SCREEN_SPECS.md §S7: "Optional
   *  'Example' blocks, which can be text, code, candidate chips, a table, or a diagram") —
   *  backed by `StudentPracticeItem.context` (`PracticeItemContext`): a markdown block (prose,
   *  table, or fenced code) or an image. Renamed from `exampleCode`, which only modeled the code
   *  case and wasn't wired to any content-bank field. `null` when the item has none. */
  context: PracticeItemContext | null;
}

export interface PracticeShortAnswerQuestion extends PracticeQuestionMeta {
  type: 'short-answer';
  prompt: string;
  /** How many separate answers the question asks for (e.g. "name three…" = 3). Each gets its own
   *  labelled blank; absent or 1 means a single free-text box. */
  requiredCount?: number;
  modelAnswer: string;
  keyPoints: string[];
  /** `Question.aiExplanationText` (Markdown source), filled in by `applyGradedResult` once this
   *  question is graded — the AI Explanation panel reads it directly, never a live AI call. Empty
   *  until graded. */
  explanation: string;
}

/**
 * A Descriptive item as shown in Study Area/Zen Mode — renders through the same free-text
 * template as Short Answer (`ShortAnswerPractice`), but keeps its own `type` so the UI can label
 * and color it apart from a real Short Answer item (sidebar legend, header chip).
 */
export interface PracticeDescriptiveQuestion extends PracticeQuestionMeta {
  type: 'description';
  prompt: string;
  /** How many sub-questions this item has (2 or more). The answer area shows
   *  "Question 1 | Question 2 …" tabs; absent for a single-part question. */
  subQuestionCount?: number;
  modelAnswer: string;
  keyPoints: string[];
  /** `Question.aiExplanationText` (Markdown source), filled in by `applyGradedResult` once this
   *  question is graded — the AI Explanation panel reads it directly, never a live AI call. Empty
   *  until graded. */
  explanation: string;
}

/**
 * A Critical Thinking item as shown in Study Area/Zen Mode — same free-text template as Short
 * Answer/Descriptive, own `type` for the same labeling reason.
 */
export interface PracticeCriticalThinkingQuestion extends PracticeQuestionMeta {
  type: 'critical-thinking';
  prompt: string;
  /** How many sub-questions this item has (2 or more). The answer area shows
   *  "Question 1 | Question 2 …" tabs; absent for a single-part question. */
  subQuestionCount?: number;
  modelAnswer: string;
  keyPoints: string[];
  /** `Question.aiExplanationText` (Markdown source), filled in by `applyGradedResult` once this
   *  question is graded — the AI Explanation panel reads it directly, never a live AI call. Empty
   *  until graded. */
  explanation: string;
}

/**
 * An MCQ item as shown in Study Area/Zen Mode. `explanation` and `wrongOptionReasons` back the
 * feedback panel's "Correct: <text>" header, the AI Explanation panel, and the "Why the other
 * options are wrong" table — an option *is* its own text now (no separate id), so
 * `correctOptionId`/`wrongOptionReasons` are keyed by that exact text; `wrongOptionReasons` should
 * omit `correctOptionId`. `explanation` is `Question.aiExplanationText` (Markdown source), filled
 * in by `applyGradedResult` once this question is graded — the AI Explanation panel reads it
 * directly, never a live AI call. Empty until graded.
 */
export interface PracticeMcqQuestion extends PracticeQuestionMeta {
  type: 'mcq';
  prompt: string;
  options: string[];
  correctOptionId: string;
  explanation: string;
  wrongOptionReasons: Record<string, string>;
}

/** A Practical Playground diagram item (UML/ERD/flowchart) as shown in Study Area/Zen Mode. */
export interface PracticeDiagramQuestion extends PracticeQuestionMeta {
  type: 'diagram';
  prompt: string;
  practicalKind: PracticalKindValue;
  modelAnswer: string;
  /** The model diagram's draw.io XML, revealed after grading. */
  modelDiagramXml: string;
  explanation: string;
}

/** A Practical Playground code item as shown in Study Area/Zen Mode. */
export interface PracticeCodeQuestion extends PracticeQuestionMeta {
  type: 'code';
  prompt: string;
  practicalKind: PracticalKindValue;
  modelAnswer: string;
  explanation: string;
}

/**
 * Any Study Area/Zen Mode question, regardless of type — a real Zen session mixes these (see the
 * "Item types" sidebar legend). Discriminate on `type` to narrow.
 */
export type PracticeQuestion =
  | PracticeMcqQuestion
  | PracticeShortAnswerQuestion
  | PracticeDescriptiveQuestion
  | PracticeCriticalThinkingQuestion
  | PracticeDiagramQuestion
  | PracticeCodeQuestion;

/** The three question types that share the free-text template (`ShortAnswerPractice`) — Short
 *  Answer, Descriptive, and Critical Thinking all answer into one text box (or sub-question tabs
 *  for Descriptive), unlike MCQ's option list. */
export type PracticeFreeTextQuestion =
  PracticeShortAnswerQuestion | PracticeDescriptiveQuestion | PracticeCriticalThinkingQuestion;
