import { FUZZY_MATCH_THRESHOLD, levenshteinDistance } from '@topsprep/types';

// Below this normalized length, a term must match exactly — "get" vs "set" or "lifo" vs "fifo" are
// one edit apart but mean different things, so fuzzy matching only applies to longer terms.
const FUZZY_MIN_LENGTH = 5;

// Re-exported for this module's existing importers — the algorithm and its threshold now live in
// `@topsprep/types` (`FUZZY_MATCH_THRESHOLD`/`levenshteinDistance`) so the School smart-suggest
// lookup (`apps/api/src/school/`) can reuse them without reaching into content-bank internals.
export { FUZZY_MATCH_THRESHOLD, levenshteinDistance };

/**
 * @description Canonical form for comparing free-text answers: Unicode-folded, lowercase,
 * punctuation collapsed to single spaces. `+` and `#` are kept so "C++"/"C#" don't both collapse
 * to "c".
 */
export function normalizeAnswerText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9+#]+/g, ' ')
    .trim();
}

/** Typo-tolerant equality on two already-normalized strings — exact below `FUZZY_MIN_LENGTH`. */
export function isFuzzyMatch(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < FUZZY_MIN_LENGTH) return false;
  const similarity = 1 - levenshteinDistance(a, b) / Math.max(a.length, b.length);
  return similarity >= FUZZY_MATCH_THRESHOLD;
}

/** Rounds a score to the 2 decimals `ItemResponse.pointsAwarded` (Decimal(6,2)) stores. */
export function roundPoints(value: number): number {
  return Math.round(value * 100) / 100;
}
