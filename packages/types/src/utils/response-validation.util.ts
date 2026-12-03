import { decodeSubAnswers } from './sub-answer.util.js';

/** Below this word count, a Description/Critical Thinking response is rejected before the AI
 *  ever sees it — shared by the student UI (blocks Submit) and the server (blocks the AI call). */
export const MIN_FREE_TEXT_WORDS = 5;
/** Below this character count, same as `MIN_FREE_TEXT_WORDS` — catches a short run of long-ish
 *  single-character "words" (e.g. "a b c d e") that `MIN_FREE_TEXT_WORDS` alone would let through. */
export const MIN_FREE_TEXT_CHARS = 10;

export type FreeTextValidationError = 'empty' | 'too-short';

/** One subquestion's outcome — `index` is its position among `encodeSubAnswers`' parts (always
 *  `[{ index: 0, ... }]` for a single-part item). */
export interface SubAnswerValidation {
  index: number;
  error: FreeTextValidationError | null;
}

export interface FreeTextResponseValidation {
  valid: boolean;
  parts: SubAnswerValidation[];
}

/** A drawn part counts once its draw.io XML has at least one shape (`<mxCell>` beyond the two
 *  root cells every canvas starts with) — the server re-checks it properly when grading. */
export function isDrawnPartNonBlank(xml: string): boolean {
  if (!xml.includes('<mxGraphModel') && !xml.includes('<mxfile')) return false;
  const cells = xml.match(/<mxCell\b/g) ?? [];
  return cells.length > 2;
}

function validatePart(text: string, drawn: boolean): FreeTextValidationError | null {
  if (drawn) return isDrawnPartNonBlank(text) ? null : text.trim() ? 'too-short' : 'empty';
  const trimmed = text.trim();
  if (trimmed.length === 0) return 'empty';
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length < MIN_FREE_TEXT_WORDS || trimmed.length < MIN_FREE_TEXT_CHARS) {
    return 'too-short';
  }
  return null;
}

/**
 * @description Deterministic pre-AI gate for Description/Critical Thinking responses — never the
 * AI's call, so it's reproducible and free. Rejects when the whole response is empty or too
 * short, and — for a multi-part item (`subQuestionCount` > 1) — when any *one* subquestion alone
 * is empty or too short, even if every other part is fine (a partial response shouldn't buy a
 * full AI grading pass). `subQuestionCount` of `undefined`/`1` treats `text` as a single part.
 * `drawnParts` lists the (0-based) sub-questions answered by drawing a diagram: those are checked
 * for a non-blank canvas instead of a word count.
 */
export function validateFreeTextResponse(
  text: string,
  subQuestionCount?: number,
  drawnParts?: ReadonlySet<number>,
): FreeTextResponseValidation {
  const count = subQuestionCount && subQuestionCount > 1 ? subQuestionCount : 1;
  const rawParts = count > 1 ? decodeSubAnswers(text, count) : [text];
  const parts = rawParts.map((part, index) => ({
    index,
    error: validatePart(part, drawnParts?.has(index) ?? false),
  }));
  return { valid: parts.every((part) => part.error === null), parts };
}
