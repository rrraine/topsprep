import type { CodeTestCase } from './code-execution.interface.js';
import type { PracticeItemContext } from './practice-item-context.interface.js';

// Note: Descriptive, Critical Thinking, and Performance/Case Analysis all render through the
// 'short-answer' template below (a free-text box) at this layer — same as Descriptive already
// does (see `toPracticeQuestion`/`toFreeTextAnswer` in apps/student/lib/practice-routing-api.ts).
// They stay distinct types one layer up, in `StudentItemContent`/`ContentBankItemType`.
export type PracticeQuestionType = 'mcq' | 'short-answer' | 'diagramming' | 'programming';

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
 * Teacher-Reviewed/reference-lesson feedback metadata. Unlike Mock Exam (design rule #5),
 * Practice/Zen reveals feedback per item. `reviewer` is set only when `isTeacherReviewed` is
 * true. `referenceLessonUrl` links out to the official syllabus source rather than reproducing
 * excerpt text in-app (design rule #4) — omit it if none exists yet.
 */
export interface PracticeQuestionMeta {
  id: string;
  topic: string;
  /** Drives the header's "New" badge and the "Recommended for new topics" reveal-answer hint. */
  isNewTopic: boolean;
  isTeacherReviewed: boolean;
  reviewer: PracticeReviewer | null;
  referenceLessonUrl: string | null;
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
  modelAnswer: string;
  keyPoints: string[];
}

export interface PracticeMcqOption {
  id: string;
  text: string;
}

/**
 * An MCQ item as shown in Study Area/Zen Mode. `explanation` and `wrongOptionReasons` back the
 * feedback panel's "Correct: <letter> — <text>" header, its explanation paragraph, and the "Why
 * the other options are wrong" table — `wrongOptionReasons` is keyed by option id and should omit
 * `correctOptionId`.
 */
export interface PracticeMcqQuestion extends PracticeQuestionMeta {
  type: 'mcq';
  prompt: string;
  options: PracticeMcqOption[];
  correctOptionId: string;
  explanation: string;
  wrongOptionReasons: Record<string, string>;
}

/**
 * A Diagramming item as shown in Study Area/Zen Mode. Self-assessed against
 * `referenceDiagramUrl`, never auto-graded (design rule) — `rationale` backs the Rationale tab's
 * explanation of what a well-structured diagram should include, not a pass/fail verdict.
 */
export interface PracticeDiagrammingQuestion extends PracticeQuestionMeta {
  type: 'diagramming';
  prompt: string;
  rationale: string;
  /** Seeds `<DiagramCanvasSlot />`'s eventual "compare to reference" view. */
  referenceDiagramUrl: string | null;
}

/**
 * A Programming item as shown in Study Area/Zen Mode. `rationale` backs the Rationale tab's
 * explanation (e.g. comparing approaches/complexity), same role as Diagramming's `rationale` —
 * neither of the three Programming Figma frames mock up a "Correct: ..." structure the way MCQ's
 * does, since there's no single correct option here. Unlike Mock Exam (design rule #5),
 * `<CodeExecutionPanelSlot />` may eventually reveal real per-test-case results here once Judge0
 * wiring lands — none of the three frames mock that state either, so it stays a documented stub
 * for now rather than an invented result list.
 */
export interface PracticeProgrammingQuestion extends PracticeQuestionMeta {
  type: 'programming';
  prompt: string;
  constraints: string[];
  /** Backend's supported-language keys this item accepts (e.g. `['python', 'java']`). */
  languages: string[];
  /** Starter source keyed by language — falls back to an empty editor if a language has none. */
  starterCodeByLanguage: Record<string, string>;
  testCases: CodeTestCase[];
  rationale: string;
}

/**
 * Any Study Area/Zen Mode question, regardless of type — a real Zen session mixes these (see the
 * "Item types" sidebar legend). Discriminate on `type` to narrow.
 */
export type PracticeQuestion =
  | PracticeMcqQuestion
  | PracticeShortAnswerQuestion
  | PracticeDiagrammingQuestion
  | PracticeProgrammingQuestion;
