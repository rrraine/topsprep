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
  /** 1-based position within its Topic's question list (`"<topic position>-NN"` in
   *  `library-overview.util.ts`) — the syllabus `code`/`questionCode` columns this used to derive
   *  from were both removed from the schema, so this is positional now, not a stable syllabus
   *  reference. */
  num: string;
  type: LibraryQuestionType;
  /** The item's `questionText`, shown clamped to 2 lines — not truncated server-side. */
  text: string;
  lastResult: 'none' | 'correct' | 'wrong';
}

/**
 * The handoff's "Subtopic" (Section row → Subtopic card → Question list, Standards §6.16) maps
 * to this schema's `Topic` — where `Question`s and `MasteryEstimate` actually attach. The
 * schema's own `Subsection` layer in between is flattened away here, same as `SyllabusTopicEntry`
 * already does for the Knowledge Map. `desc` is always `''`: `Topic` has no description field and
 * design rule #4 forbids writing new syllabus-excerpt copy.
 */
export interface LibrarySubtopic {
  id: string;
  /** 1-based position within its Section — `Topic.code` was removed from the schema, so this is
   *  positional now, not a stable syllabus reference. */
  num: string;
  name: string;
  desc: string;
  /** 0–100, or `null` if the student has no `MasteryEstimate` row for this Topic yet. */
  pct: number | null;
  questions: LibraryQuestion[];
}

/** The handoff's "Section" — this schema's `Section` (same word, same grain). */
export interface LibrarySection {
  id: string;
  /** 1-based position within its Domain — `Section.code` was removed from the schema. */
  num: string;
  name: string;
  /** Rollup of its Subtopics' `pct`, `null` if none has a mastery estimate yet. */
  pct: number | null;
  subtopics: LibrarySubtopic[];
}

/** The handoff's "Domain" (M1–M4) — this schema's `Domain`. */
export interface LibraryDomain {
  /** `M${Domain.id}` (1→M1 … 4→M4) — `Domain.code` was removed from the schema; `id` is a stable
   *  1-4 autoincrement assigned in M1-M4 seed order, so this derivation holds as long as the seed
   *  order is never changed. */
  code: string;
  name: string;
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
