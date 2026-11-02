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

/** One practice item in the Library's inline question list under a Subtopic. */
export interface LibraryQuestion {
  id: string;
  /** `questionCode` when the item was sourced from the official bank (e.g. `M3-3.3.1.1-001`),
   *  else a derived `"<topic code>-NN"` — see `library-overview.util.ts`. Never the mockup's
   *  exact `"1.1.1-03"` depth, since the real syllabus has one more level (see `LibrarySubtopic`). */
  num: string;
  type: LibraryQuestionType;
  /** The item's `question` text, shown clamped to 2 lines — not truncated server-side. */
  text: string;
  lastResult: 'none' | 'correct' | 'wrong';
}

/**
 * The handoff's "Subtopic" (Section row → Subtopic card → Question list, Standards §6.16) maps
 * to this schema's `Topic`, not its `Subtopic` model — `Topic` is where `PracticeItem`s and
 * `MasteryEstimate` actually attach (schema.prisma's `Area` doc comment); the schema's own
 * `Subsection` layer in between is flattened away here, same as `SyllabusTopicEntry` already does
 * for the Knowledge Map. `desc` is the card's one-line description (Standards §6.16), built from the Topic's own
 * Subtopic names (`Covers: A, B, C +2 more`) — `Topic` has no description field and design rule
 * #4 forbids writing new syllabus-excerpt copy. Empty when the Topic has no Subtopics.
 */
export interface LibrarySubtopic {
  id: string;
  /** The Topic's official syllabus code, e.g. `1.2.1.1`. */
  num: string;
  name: string;
  desc: string;
  /** 0–100: how many of this Topic's questions the student has answered at least once (not
   *  their mastery). `null` when the Topic has no questions. */
  pct: number | null;
  questions: LibraryQuestion[];
}

/** The handoff's "Section" — this schema's `Section` (same word, same grain). */
export interface LibrarySection {
  id: string;
  /** Official syllabus section code, e.g. `1.2`. */
  num: string;
  name: string;
  /** 0–100 share of all its questions answered, `null` when it has none. */
  pct: number | null;
  subtopics: LibrarySubtopic[];
}

/** The handoff's "Domain" (M1–M4) — this schema's `Area`. */
export interface LibraryDomain {
  code: string;
  name: string;
  /** 0–100 share of all its questions answered, `null` when it has none. */
  pct: number | null;
  sections: LibrarySection[];
}

/** `GET /student/library` response — the whole published question bank, syllabus-ordered. */
export interface LibraryOverview {
  domains: LibraryDomain[];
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
  timeLimitMin: 0 | 5 | 10 | 20 | 30 | 60;
  check: 'each' | 'end';
}
