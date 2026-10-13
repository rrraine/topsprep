/**
 * Short Answer authoring shapes — Type A (Identification) and Type B (Short Written Response)
 * are different enough that they share only `requiredCount`. Both live in
 * `PracticeItem.contentData`/`ItemDraft.contentData` (discriminated by `subtype`), same as MCQ's
 * `options`/`answer` — `referenceAnswer` (Written-only) lives here too rather than as its own
 * column, for the same reason.
 */
export type ShortAnswerSubtype = 'IDENTIFICATION' | 'WRITTEN';

/** One acceptable exact answer for an Identification item, plus its true-synonym aliases (0–7,
 *  enforced by the authoring UI, not this type). `id` is positional (1-based). */
export interface ShortAnswerModelAnswer {
  id: number;
  text: string;
  aliases: string[];
}

export interface IdentificationContentData {
  subtype: 'IDENTIFICATION';
  /** How many of `answers` the student must give for full credit — 1 ≤ requiredCount ≤ answers.length. */
  requiredCount: number;
  answers: ShortAnswerModelAnswer[];
}

/**
 * A concept/misconception matches either as one fixed word pair (`pair`) or as any one of several
 * equivalent word pairs (`anyPair`) — e.g. "stack is LIFO" is a single pair, while "operations
 * bound correctly" accepts any of several stack/queue-specific verb pairs.
 */
export type ShortAnswerTermMatch =
  { type: 'pair'; terms: [string, string] } | { type: 'anyPair'; pairs: [string, string][] };

export type ShortAnswerConcept = { id: number; label: string } & ShortAnswerTermMatch;

/** Accepted phrasing for a "because / so / since" clause — a reason matches if any of `terms`
 *  appears in the clause. Shape inferred from the spec's prose; no example was given. */
export interface ShortAnswerReason {
  id: number;
  label: string;
  terms: string[];
}

export type ShortAnswerMisconception = { id: string; penalty: number } & ShortAnswerTermMatch;

export interface WrittenContentData {
  subtype: 'WRITTEN';
  /** Full model answer, shown to the student only after grading. */
  referenceAnswer: string;
  /** How many `concepts` the student must hit for full credit. */
  requiredCount: number;
  /** Phrase → canonical key word, applied during normalization (e.g. "last in first out" → "lifo"). */
  aliasMap: Record<string, string>;
  /** Harmless filler words/phrases ignored during clause accounting (e.g. "data structure"). */
  neutral: string[];
  concepts: ShortAnswerConcept[];
  reasons: ShortAnswerReason[];
  misconceptions: ShortAnswerMisconception[];
}

export type ShortAnswerContentData = IdentificationContentData | WrittenContentData;
