// Below this normalized length, a term must match exactly — "get" vs "set" or "lifo" vs "fifo" are
// one edit apart but mean different things, so fuzzy matching only applies to longer terms.
const FUZZY_MIN_LENGTH = 5;

/** Minimum Levenshtein similarity (1 − distance / longer length) for a typo-tolerant match, e.g.
 *  "encapsulaton" ≈ "encapsulation" (0.92), but not "inheritance" vs "instance". */
export const FUZZY_MATCH_THRESHOLD = 0.85;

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

/** Classic two-row Levenshtein edit distance. */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const substitution = (previous[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1);
      current[j] = Math.min((previous[j] ?? 0) + 1, (current[j - 1] ?? 0) + 1, substitution);
    }
    previous = current;
  }
  return previous[b.length] ?? 0;
}

/** Typo-tolerant equality on two already-normalized strings — exact below `FUZZY_MIN_LENGTH`. */
export function isFuzzyMatch(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < FUZZY_MIN_LENGTH) return false;
  const similarity = 1 - levenshteinDistance(a, b) / Math.max(a.length, b.length);
  return similarity >= FUZZY_MATCH_THRESHOLD;
}

/** Whether `phrase` appears in `text` as whole words (both already normalized). */
export function containsPhrase(text: string, phrase: string): boolean {
  if (!phrase) return false;
  return ` ${text} `.includes(` ${phrase} `);
}

/** Rounds a score to the 2 decimals `ItemResponse.pointsAwarded` (Decimal(6,2)) stores. */
export function roundPoints(value: number): number {
  return Math.round(value * 100) / 100;
}
