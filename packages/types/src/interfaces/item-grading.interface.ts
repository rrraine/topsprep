import type { CodeTestCase, ExecutionVerdict } from './code-execution.interface.js';
import type { ContentBankDifficulty } from './content-bank-item.interface.js';
import type { TopicMasteryEstimate } from './knowledge-map.interface.js';
import type { PracticeItemContext } from './practice-item-context.interface.js';
import type { PracticeMcqOption } from './practice-session.interface.js';

/**
 * Multiple-choice `PracticeItem.contentData` — `answer` is the id of the correct entry in
 * `options` (the question bank uses `A`–`D`). Single-select, graded all-or-nothing.
 */
export interface McqContentData {
  options: PracticeMcqOption[];
  answer: string;
}

/** A rubric criterion as shown to the student — what's assessed and what it's worth, without the
 *  per-level wording the AI grades against. */
export interface StudentRubricCriterion {
  id: string;
  label: string;
  points: number;
}

/**
 * The type-specific part of an item as served to a student in Study Area/Zen Mode — every answer
 * key is stripped server-side (MCQ `answer`, Identification `answers`, hidden Coding test cases,
 * rubric model answers). Discriminate on `type`, then `subtype`. The context block any of these
 * may carry (e.g. the code snippet an MCQ question refers to) is no longer per-variant `scenario`
 * — it's `StudentPracticeItem.context`, shared across every type (see `PracticeItemContext`).
 */
export type StudentItemContent =
  | { type: 'multiple-choice'; options: PracticeMcqOption[] }
  | {
      type: 'short-answer';
      subtype: 'IDENTIFICATION';
      /** How many answers earn full credit — drives the number of answer inputs shown. */
      requiredCount: number;
    }
  | { type: 'short-answer'; subtype: 'WRITTEN'; maxWords: number }
  | { type: 'description'; maxWords: number }
  | {
      type: 'critical-thinking';
      maxWords: number;
      /** Admin-set 40–100 — same role as Performance's `totalScore`, shown so the student knows
       *  what this item is worth (unlike Descriptive's fixed, unstated 30). */
      totalScore: number;
    }
  | {
      type: 'performance';
      subtype: 'CODING';
      /** The first `CODING_SAMPLE_TEST_CASE_COUNT` test cases — the rest stay hidden. */
      sampleTestCases: CodeTestCase[];
    }
  | {
      type: 'performance';
      subtype: 'UML_DIAGRAM' | 'CASE_ANALYSIS';
      rubric: StudentRubricCriterion[];
    };

/** One practice item, safe to send to a student before they answer. */
export interface StudentPracticeItem {
  id: string;
  topicId: string;
  topicName: string;
  /** The topic's syllabus Area, e.g. `M1` / "M1 Software Development" — `null` only if the topic
   *  isn't linked into the syllabus tree. Shown as the exam question heading's domain tile. */
  areaCode: string | null;
  areaName: string | null;
  difficulty: ContentBankDifficulty;
  question: string;
  /** Optional context block shown above `question` — any item type may carry one (e.g. the code
   *  snippet an MCQ question refers to, or a diagram the student must read to answer). Replaces
   *  the old per-type `scenario` field. */
  context: PracticeItemContext | null;
  maxPoints: number;
  /** Per-item override, else the topic's official syllabus link (design rule #4 — link out only). */
  referenceLessonUrl: string | null;
  content: StudentItemContent;
}

/**
 * A student's answer to one item — must match the item's `type`/`subtype`, or the submission is
 * rejected. Identification sends one entry per answer input; Written sends exactly one entry.
 * `UML_DIAGRAM` sends the raw draw.io XML (compressed or not) exported from the embed.
 */
export type PracticeItemAnswer =
  | { type: 'multiple-choice'; selectedOptionId: string }
  | { type: 'short-answer'; answers: string[] }
  | { type: 'description'; text: string }
  | { type: 'critical-thinking'; text: string }
  | { type: 'performance'; subtype: 'CODING'; language: string; sourceCode: string }
  | { type: 'performance'; subtype: 'CASE_ANALYSIS'; text: string }
  | { type: 'performance'; subtype: 'UML_DIAGRAM'; diagramXml: string };

export type RubricQualityLevel =
  'excellent' | 'satisfactory' | 'unsatisfactory' | 'poor' | 'incorrect';

/** How a score was arrived at — more than one applies to a pipeline (e.g. Coding). */
export type GradingMethod =
  | 'exact-match'
  | 'alias-match'
  | 'fuzzy-match'
  | 'ai-rubric'
  | 'test-cases'
  /** Revealed before answering — recorded as a miss (reveal-as-miss), never graded. */
  | 'revealed';

/** One rubric row's outcome: the AI's match percentage, mapped through the item's leniency to a
 *  quality level, then to points. */
export interface RubricCriterionScore {
  criterionId: string;
  label: string;
  maxPoints: number;
  matchPercent: number;
  level: RubricQualityLevel;
  pointsAwarded: number;
  comment: string | null;
}

/**
 * Server-side grading outcome for one response. `status: 'ungraded'` only when an AI-graded type's
 * AI call failed and there's no deterministic fallback — `pointsAwarded`/`isCorrect` are then
 * `null` and the response doesn't move the mastery estimate.
 */
export interface ItemGradingResult {
  status: 'graded' | 'ungraded';
  pointsAwarded: number | null;
  maxPoints: number;
  /** Full credit. The binary evidence BKT consumes (MCQ/short-answer only). */
  isCorrect: boolean | null;
  methods: GradingMethod[];
  /** Empty for MCQ/Identification (rubric-graded types only: Written, Description, Performance). */
  rubric: RubricCriterionScore[];
  /** Identification only — the model answers the student hit. Always empty for every rubric-graded
   *  type (Written included — rubric scoring doesn't produce a per-answer hit list). */
  matchedAnswers: string[];
  /** Coding only. */
  testCases: { verdict: ExecutionVerdict; passedCount: number; totalCount: number } | null;
  /** Short AI-written feedback, when an AI step ran and succeeded. */
  feedback: string | null;
}

/** Answer key revealed after a practice response (Study Area/Zen only — never Mock Exam). */
export interface ItemAnswerReveal {
  /** multiple-choice only. */
  correctOptionId: string | null;
  /** Identification: each model answer with its aliases, e.g. "encapsulation (data hiding)". */
  acceptedAnswers: string[];
  /** Written/Description/Critical Thinking `explanation`, or a Performance `modelAnswer`. */
  modelAnswer: string | null;
}

/** Response to `POST /student/practice/sessions/:id/responses`. */
export interface PracticeResponseResult {
  grading: ItemGradingResult;
  reveal: ItemAnswerReveal;
  /** The item's author-written explanation. */
  explanation: string;
  /** The topic's updated estimate, or `null` when this response doesn't count toward mastery. */
  mastery: TopicMasteryEstimate | null;
}

/** `GET /student/practice/sessions/:id` — the session header and resume state. */
export interface PracticeSessionSummary {
  id: string;
  mode: 'DIAGNOSTIC' | 'STUDY_AREA' | 'ZEN' | 'MOCK_EXAM' | 'TARGETED';
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'ABANDONED';
  /** Study Area only. */
  topicId: string | null;
  topicName: string | null;
  /** 1-based ordinal among the student's sessions of this mode, e.g. "Session 4". */
  sessionNumber: number;
  /** Items already answered in this session, in answer order. */
  answeredItemIds: string[];
}

/** `POST /student/practice/sessions/:id/next-items` — the next adaptively routed items. */
export interface NextPracticeItemsResult {
  items: StudentPracticeItem[];
  /** Every item in scope has now been served this session — stop asking for more. */
  exhausted: boolean;
}
