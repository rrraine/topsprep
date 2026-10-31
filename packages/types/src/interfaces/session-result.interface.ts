import type {
  PracticeItemAnswer,
  PracticeResponseResult,
  StudentPracticeItem,
} from './item-grading.interface.js';
import type { LibraryQuestionType } from './library.interface.js';

/**
 * One answered (or revealed-as-missed) item in a session's results (Standards §6.18 "Questions
 * card"). `status` is `'self'` when grading couldn't produce a right/wrong verdict — the
 * handoff's README assumes Descriptive/Performance always fall here ("no self-grading yet"),
 * but this codebase already AI-grades both via a rubric (see `content-bank/grading/`), so a
 * graded Description/Performance response is `'right'`/`'wrong'` like any other type; `'self'`
 * is for the case grading genuinely didn't produce a verdict (`isCorrect: null`).
 */
export interface SessionResultItem {
  /** 1-based position in the session's own answer order — the read-only view's "Qn of N". */
  index: number;
  questionId: string;
  type: LibraryQuestionType;
  /** Domain code, e.g. `M1` — see `LibraryDomain.code`'s doc comment for the derivation. */
  domain: string;
  /** Domain name, e.g. `Software Development`. */
  domainName: string;
  status: 'right' | 'wrong' | 'self';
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

/** `GET /student/practice/sessions/:id/results` response. Covers Zen/Targeted — Mock Exam keeps
 *  its own existing result page (`/practice/mock-exam/:id/result`), which has a different shape
 *  (`MockExamResult`) this doesn't replace. */
export interface SessionResult {
  id: string;
  /** "Zen Session #N complete" / "Practice Session #N complete". */
  title: string;
  mode: 'ZEN' | 'TARGETED';
  items: SessionResultItem[];
  domainDeltas: SessionResultDomainDelta[];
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
  item: StudentPracticeItem;
  /** `null` only for a reveal-as-miss response with nothing submitted. */
  submittedAnswer: PracticeItemAnswer | null;
  result: PracticeResponseResult;
}
