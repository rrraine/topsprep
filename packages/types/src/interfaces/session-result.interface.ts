import type {
  PracticeItemAnswer,
  PracticeResponseResult,
  StudentPracticeItem,
} from './item-grading.interface.js';
import type { LibraryQuestionType } from './library.interface.js';

/**
 * One item the session gave the student — answered, revealed-as-missed, or skipped
 * (`'unanswered'`: served but never answered, 0 points) — in a session's results (Standards §6.18 "Questions
 * card"). `status` is `'self'` when grading couldn't produce a right/wrong verdict — the
 * handoff's README assumes Descriptive/Performance always fall here ("no self-grading yet"),
 * but this codebase already AI-grades both via a rubric (see `content-bank/grading/`), so a
 * graded Description/Performance response is `'right'`/`'wrong'` like any other type; `'self'`
 * is for the case grading genuinely didn't produce a verdict (`isCorrect: null`).
 */
export interface SessionResultItem {
  /** 1-based position in the order the session served its questions (answer order for sessions
   *  from before served items were recorded) — the review view's "Qn of N". */
  index: number;
  questionId: string;
  /** Simulation Exam only: the original TOPCIT question number; rows sharing one are parts of
   *  the same question. Absent for every other session. */
  displayNumber?: number;
  /** Simulation Exam only: 1, 2, 3... for a part; `null` for a single-part question. */
  partNumber?: number | null;
  type: LibraryQuestionType | 'diagram' | 'code';
  /** Domain code, e.g. `M1` — see `LibraryDomain.code`'s doc comment for the derivation. */
  domain: string;
  /** Domain name, e.g. `Software Development`. */
  domainName: string;
  status: 'right' | 'wrong' | 'self' | 'unanswered';
  points: number;
  maxPoints: number;
  /** Readable rendering of the stored answer — the selected option's text, typed text, etc. —
   *  not the raw `PracticeItemAnswer` JSON. `"No answer"` for a revealed-as-miss response. */
  yourAnswer: string;
  correctAnswer: string;
  /** The first sentence of the item's author-written explanation. */
  why: string;
  /** The full question text, for the Questions card's row preview. */
  questionText: string;
}

/** One domain's mastery change across the session (Standards §6.18 "Domain rows"). */
export interface SessionResultDomainDelta {
  /** Domain code, e.g. `M1`. */
  code: string;
  name: string;
  /** 0–100. */
  from: number;
  /** 0–100. */
  to: number;
  /** `false` for a domain with no items in this session — Standards: these sort last, muted,
   *  "Not in this session". */
  inSession: boolean;
}

/** One chosen topic's result in a TARGETED session (the Library practice's "This session"). */
export interface SessionResultTopicDelta {
  topicId: string;
  name: string;
  /** Mastery 0–100 before and after the session — same rule as `SessionResultDomainDelta`. */
  from: number;
  to: number;
  /** `false` when nothing in this topic was answered — shown muted. */
  inSession: boolean;
  correct: number;
  answered: number;
  /** Questions from this topic the session gave the student. */
  total: number;
}

/** `GET /student/practice/sessions/:id/results` response. Covers Zen/Targeted — Mock Exam keeps
 *  its own existing result page (`/practice/mock-exam/:id/result`), which has a different shape
 *  (`MockExamResult`) this doesn't replace. */
export interface SessionResult {
  id: string;
  /** "Zen Session #N complete" / "Practice Session #N complete" / "Mock Exam #N review". */
  title: string;
  mode: 'ZEN' | 'TARGETED' | 'MOCK_EXAM';
  /** TOPCIT Simulation Exam only — the paper's total points: the score's denominator, however
   *  many questions were answered. Absent for every other session. */
  paperTotalPoints?: number;
  items: SessionResultItem[];
  domainDeltas: SessionResultDomainDelta[];
  /** TARGETED only — one row per topic chosen in Practice setup; `null` for Zen. */
  topicDeltas: SessionResultTopicDelta[] | null;
}

/**
 * `GET /student/practice/sessions/:id/results/:index` response (Standards §6.18's "Read-only
 * question view") — the one `SessionResultItem` at `index`, but with everything the live
 * Zen templates need to re-render it, not the flattened display strings `SessionResultItem`
 * carries. `item`/`result` are in the exact shape the live session already works with
 * (`StudentPracticeItem`, `PracticeResponseResult`), so the client reuses `toPracticeQuestion` +
 * `applyGradedResult` — the same functions a live session uses to reveal feedback — instead of a
 * second, parallel mapping.
 */
export interface SessionResultItemDetail {
  index: number;
  /** `false` for a skipped question — `submittedAnswer` is `null` and `result` only carries the
   *  answer key (ungraded, 0 points). */
  answered: boolean;
  item: StudentPracticeItem;
  /** `null` only for a reveal-as-miss response with nothing submitted. */
  submittedAnswer: PracticeItemAnswer | null;
  result: PracticeResponseResult;
}
