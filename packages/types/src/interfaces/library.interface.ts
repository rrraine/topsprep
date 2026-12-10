import type { ContentBankItemType } from './content-bank-item.interface.js';

/**
 * The Library's question-type discriminant (Pebble handoff's `QType`). Reuses the single source
 * of truth `ContentBankItemType` rather than the handoff's `'mc'|'short'|'desc'|'perf'` shorthand
 * — one type union for "what kind of item is this" across the whole app, not a second one coined
 * for this screen. Display labels ("Multiple choice" · "Short answer" · "Descriptive" ·
 * "Performance", docs/UI Design Standards.md §6A) are a separate presentation-layer map, since
 * other screens (e.g. the Admin Content Bank) label the same values differently ("MCQ").
 */
export type LibraryQuestionType = ContentBankItemType;

/** One practice item in the Library's inline question list under a Topic. */
export interface LibraryQuestion {
  id: string;
  /** `"<Topic's syllabus code>-NN"` (1-based position within its Topic's question list) — there's
   *  no per-question syllabus code to derive from. */
  num: string;
  type: LibraryQuestionType;
  /** The item's `questionText`, shown clamped to 2 lines — not truncated server-side. */
  text: string;
  lastResult: 'none' | 'correct' | 'wrong';
}

/**
 * The handoff's "Subtopic" (Section row → Subtopic card → Question list, Standards §6.16) maps
 * to this schema's `Topic` — where `Question`s and `MasteryEstimate` actually attach. The
 * schema's own `Subsection` layer in between is flattened away as its own tier here, same as
 * `SyllabusTopicEntry` already does for the Knowledge Map — but `desc` is that Subsection's own
 * `description` (Markdown source), since `Topic` itself still has no description column and this
 * is the closest real syllabus text available. Empty string only if the Subsection has none yet.
 */
export interface LibrarySubtopic {
  id: string;
  /** The Topic's official syllabus code up to its `__` slug separator (e.g. `1.1.1`). */
  num: string;
  name: string;
  /** Markdown source (the parent Subsection's `description`) — render through `MarkdownText`,
   *  never as raw text. */
  desc: string;
  /** 0–100, or `null` if the student has no `MasteryEstimate` row for this Topic yet. */
  pct: number | null;
  questions: LibraryQuestion[];
}

/** The handoff's "Section" — this schema's `Section` (same word, same grain). */
export interface LibrarySection {
  id: string;
  /** The Section's official syllabus code (e.g. `1.1`). */
  num: string;
  name: string;
  /** `Section.description`, Markdown source — render through `MarkdownText`. Empty when the
   *  syllabus has no text for it. */
  desc: string;
  /** Rollup of its Subtopics' `pct`, `null` if none has a mastery estimate yet. */
  pct: number | null;
  subtopics: LibrarySubtopic[];
}

/** The handoff's "Domain" (M1–M4) — this schema's `Domain`. */
export interface LibraryDomain {
  /** `Domain.code`, the fixed TOPCIT convention `M1`–`M4`. */
  code: string;
  name: string;
  /** Rollup of its Sections' `pct`, `null` if none has a mastery estimate yet. */
  pct: number | null;
  sections: LibrarySection[];
}

/** `GET /student/library` response — the whole published question bank, syllabus-ordered. */
export interface LibraryOverview {
  domains: LibraryDomain[];
}

/** `GET /student/library/topics/:topicId/questions` response — one page of a single Topic's
 *  question list (the Subtopic card's expanded body, Standards §6.16), fetched a page at a time
 *  instead of `LibraryOverview` embedding every item for every Topic up front. */
export interface LibraryTopicQuestionsPage {
  items: LibraryQuestion[];
  /** Every published item in this Topic, not just the ones in `items`. */
  total: number;
}

/**
 * The Practice setup page's payload (design_handoff_library_practice's `PracticeConfig`),
 * `subtopicIds` is this schema's Topic ids (see `LibrarySubtopic`'s doc comment). `types: []`
 * means "All types". Not yet sent anywhere real — `POST /student/practice/sessions` only
 * supports `SessionMode`'s existing modes; wiring this in is the rebuild plan's Phase 2.4.
 */
export interface PracticeConfig {
  domain: string;
  subtopicIds: string[];
  types: LibraryQuestionType[];
  count: number;
  /** Minutes; the 90/120/180 values are only valid for a Simulation Exam (`simulationExamId`). */
  timeLimitMin: 0 | 5 | 10 | 20 | 30 | 60 | 90 | 120 | 180;
  check: 'each' | 'end';
  /** Only serve Practical Playground (diagram/code) items. */
  practicalOnly?: boolean;
  /** Marks a TOPCIT Simulation Exam attempt: such sessions never move mastery or answer stats. */
  simulationExamId?: string;
}

/** One startable Simulation Exam — `GET /student/simulation-exams`. Only a complete (fully
 *  published) paper is listed. `totalPoints` is the raw-point total of the paper. */
export interface SimulationExamOption {
  id: string;
  name: string;
  /** Stored questions on the paper (every part of a multi-part question counts). */
  itemCount: number;
  /** Original TOPCIT question numbers on the paper: the number of DISTINCT display numbers, so
   *  a question split into parts counts once. */
  numberedQuestionCount: number;
  totalPoints: number;
}
