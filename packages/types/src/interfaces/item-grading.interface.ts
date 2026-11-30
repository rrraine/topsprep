import type { TopicMasteryEstimate } from './knowledge-map.interface.js';
import type { PracticalCodeLanguage, PracticalKindValue } from '../constants/practical.constant.js';
import type { PracticeItemContext } from './practice-item-context.interface.js';

/**
 * Multiple-choice content — `MCQOption.options`/`correctAnswer` (one row per `Question`). An
 * option is its own text now (no separate id) — `answer` is the exact text of the correct entry
 * in `options`. Single-select, graded all-or-nothing.
 */
export interface McqContentData {
  options: string[];
  answer: string;
}

/**
 * The type-specific part of an item as served to a student in Zen/Targeted practice — every
 * answer key is stripped server-side (MCQ `answer`, Identification `answers`, rubric model
 * answers). Discriminate on `type`. The context block any of these may carry (e.g. the code
 * snippet an MCQ question refers to) is `StudentPracticeItem.context`, shared across every type
 * (see `PracticeItemContext`).
 */
export type StudentItemContent =
  | { type: 'multiple-choice'; options: string[] }
  | {
      type: 'short-answer';
      /** How many answers the student must give (one per blank named in the question text) —
       *  drives the number of answer inputs shown. Identification style only now. */
      requiredCount: number;
    }
  | {
      type: 'description';
      maxWords: number;
      /** Present when the item has sub-questions (2 or more) — the screen shows one answer box per
       *  part. Absent for a single-part item. */
      subQuestionCount?: number;
    }
  | {
      type: 'critical-thinking';
      maxWords: number;
      /** Admin-set {40,60,80,100} — `Question.criticalThinkingScore` — shown so the student knows
       *  what this item is worth (unlike Descriptive's fixed, unstated 30). */
      totalScore: number;
      /** Present when the item has sub-questions (2 or more) — the screen shows one answer box per
       *  part. Absent for a single-part item. Same convention as Description's. */
      subQuestionCount?: number;
    }
  | { type: 'diagram'; practicalKind: PracticalKindValue; totalScore: number }
  | { type: 'code'; practicalKind: 'CODE'; totalScore: number };

/** One practice item, safe to send to a student before they answer. */
export interface StudentPracticeItem {
  id: string;
  topicId: string;
  topicName: string;
  /** The question's TOPCIT Domain, e.g. `M1` / "M1 Software Development" — `null` only if the
   *  topic isn't linked into the syllabus tree. Shown as the exam question heading's domain tile. */
  domainCode: string | null;
  domainName: string | null;
  question: string;
  /** Optional context block shown above `question` — any item type may carry one (e.g. the code
   *  snippet an MCQ question refers to, or a diagram the student must read to answer). */
  context: PracticeItemContext | null;
  maxPoints: number;
  content: StudentItemContent;
  /** Simulation Exam only: the original TOPCIT question number this item belongs to (several
   *  parts share one). Absent for every other session. Carries no answer information. */
  displayNumber?: number;
  /** Simulation Exam only: 1, 2, 3... for a part of a multi-part question; `null` for a
   *  single-part question. Absent outside a simulation. */
  partNumber?: number | null;
}

/**
 * A student's answer to one item — must match the item's `type`/`subtype`, or the submission is
 * rejected. Identification sends one entry per answer input; Written sends exactly one entry.
 */
export type PracticeItemAnswer =
  | { type: 'multiple-choice'; selectedOptionId: string }
  | { type: 'short-answer'; answers: string[] }
  | { type: 'description'; text: string }
  | { type: 'critical-thinking'; text: string }
  | { type: 'diagram'; xml: string }
  | { type: 'code'; code: string; language: PracticalCodeLanguage };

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
  | 'revealed'
  /** Description/Critical Thinking only — `validateFreeTextResponse` rejected the response
   *  (empty, under the word/char floor, or one blank subquestion) before the AI was ever called;
   *  0 points, deterministic. */
  | 'too-short';

/** One rubric row's outcome: the AI's match percentage, mapped through the item's leniency to a
 *  quality level, then to points. */
export interface RubricCriterionScore {
  criterionId: string;
  label: string;
  maxPoints: number;
  matchPercent: number;
  level: RubricQualityLevel;
  pointsAwarded: number;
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
  /** Identification only, one entry per blank in the student's answer order — whether that exact
   *  blank matched its corresponding accepted answer. Always empty otherwise. Position-based —
   *  the per-blank UI highlight must use this, not a text lookup into `matchedAnswers`, since two
   *  blanks can share the same accepted-answer text. */
  matchedByIndex: boolean[];
  /** Short feedback: AI-written when an AI step ran and succeeded, or a fixed deterministic
   *  message for `methods: ['too-short']`. `null` otherwise. */
  feedback: string | null;
}

/** Answer key revealed after a practice response (Zen/Targeted only — never Mock Exam). */
export interface ItemAnswerReveal {
  /** multiple-choice only. */
  correctOptionId: string | null;
  /** Identification: each model answer with its aliases, e.g. "encapsulation (data hiding)". */
  acceptedAnswers: string[];
  /** Written/Description/Critical Thinking's stored `ModelAnswer.modelText`. */
  modelAnswer: string | null;
  /** Diagram items only — the model diagram's draw.io XML; `null` for every other type (a code
   *  item's model source goes in `modelAnswer`). */
  modelDiagramXml: string | null;
}

/** Response to `POST /student/practice/sessions/:id/responses`. */
export interface PracticeResponseResult {
  grading: ItemGradingResult;
  reveal: ItemAnswerReveal;
  /** The item's AI-generated explanation (`Question.aiExplanationText`). */
  explanation: string;
  /** The topic's updated estimate, or `null` when this response doesn't count toward mastery. */
  mastery: TopicMasteryEstimate | null;
}

/**
 * What an answer or a reveal returns while feedback is withheld (a Simulation Exam attempt with
 * `check: 'end'`): the response was saved and graded server-side, but nothing about the grade, the
 * answer key or the explanation is sent until the attempt is completed.
 */
export interface PracticeResponseWithheld {
  saved: true;
  /** Discriminator — only the withheld shape carries it. */
  feedbackWithheld: true;
}

/** Response to an answer or a reveal: the full feedback, or the withheld acknowledgement. */
export type PracticeAnswerResult = PracticeResponseResult | PracticeResponseWithheld;

/** Narrows a {@link PracticeAnswerResult} to the withheld acknowledgement. */
export function isFeedbackWithheld(
  result: PracticeAnswerResult,
): result is PracticeResponseWithheld {
  return 'feedbackWithheld' in result && result.feedbackWithheld === true;
}

/** `GET /student/practice/sessions/:id` — the session header and resume state. */
export interface PracticeSessionSummary {
  id: string;
  mode: 'ZEN' | 'MOCK_EXAM' | 'TARGETED';
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'ABANDONED';
  /** 1-based ordinal among the student's sessions of this mode, e.g. "Session 4". */
  sessionNumber: number;
  /** Items already answered in this session, in answer order. */
  answeredItemIds: string[];
  /** When the session started (ISO string) — a Simulation Exam's countdown is measured from it. */
  startedAt: string;
  /** Targeted only — the stored `PracticeConfig.timeLimitMin` (0 or absent = no limit). */
  timeLimitMin?: number;
  /** Targeted only — the stored `PracticeConfig.check` (`'end'` withholds feedback until the end). */
  check?: 'each' | 'end';
  /** Simulation Exam only — the `SimulationExam` this attempt runs. */
  simulationExamId?: string;
  /** Simulation Exam only — the paper's total points (sum of the per-paper question points). */
  paperTotalPoints?: number;
}

/** Where one paper slot sits in the original TOPCIT numbering. Carries no answer information. */
export interface SimulationPaperSlot {
  questionId: string;
  /** The original TOPCIT question number (1..N). */
  displayNumber: number;
  /** 1, 2, 3... for a part of a multi-part question; `null` for a single-part question. */
  partNumber: number | null;
}

/** One already-answered paper question in a Simulation Exam resume. */
export interface SimulationSavedAnswer {
  /** The question as served (answer-stripped), at its paper points. */
  item: StudentPracticeItem;
  /** The student's own submitted answer; `null` if the question was revealed unanswered. */
  submittedAnswer: PracticeItemAnswer | null;
  /** The feedback the student already saw. Always `null` when the attempt withholds feedback
   *  until the end (`check: 'end'`), so that case carries no key, explanation or score. */
  result: PracticeResponseResult | null;
}

/** `GET /student/practice/sessions/:id/resume` — everything needed to reopen an in-progress
 *  Simulation Exam attempt with its answers. Owner-only. */
export interface SimulationResumeState {
  check: 'each' | 'end';
  /** Every question id of the paper, in paper order. */
  paperOrder: string[];
  /** The same slots, in paper order, with their original question number and part, so the
   *  client can group parts under one number before any of them has been opened. */
  paperSlots: SimulationPaperSlot[];
  /** The questions already answered (or revealed), in paper order. */
  answers: SimulationSavedAnswer[];
}

/** An open (`IN_PROGRESS`) Simulation Exam attempt — `GET /student/simulation-exams/open`. */
export interface OpenSimulationSession {
  id: string;
  simulationExamId: string;
  startedAt: string;
  /** Minutes; 0 = no limit. */
  timeLimitMin: number;
  check: 'each' | 'end';
  /** Stored questions (parts) answered, out of `totalCount`. The screen shows numbers instead. */
  answeredCount: number;
  totalCount: number;
  /** Original numbers fully answered (every part answered). */
  answeredNumberCount: number;
  /** Original numbers with some, but not all, parts answered. */
  partialNumberCount: number;
  /** Original numbers on the paper (parts count once). */
  numberedQuestionCount: number;
}

/** `GET /student/simulation-exams/open` — the open attempt, or `null` when there is none. */
export interface OpenSimulationSessionResult {
  session: OpenSimulationSession | null;
}

/** `POST /student/practice/sessions/:id/next-items` — the next adaptively routed items. */
export interface NextPracticeItemsResult {
  items: StudentPracticeItem[];
  /** Every item in scope has now been served this session — stop asking for more. */
  exhausted: boolean;
}
