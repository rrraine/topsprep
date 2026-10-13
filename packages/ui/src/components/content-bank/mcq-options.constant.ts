/** Matches the schema's `PracticeMcqOption.id` convention (same letters used by the student-facing
 *  MCQ UI's `correctOptionId`/`wrongOptionReasons`) — ids are always positional, never freely
 *  chosen. Shared by the Add Question form and the CSV importer so both assign ids the same way. */
export const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = OPTION_LETTERS.length;

/** Callers only ever pass an `index` already bounded by `MAX_OPTIONS` (a fresh option, or a
 *  post-removal reindex) — this just gives that invariant a non-`undefined` return type. */
export function optionLetterAt(index: number): string {
  return OPTION_LETTERS[index] ?? OPTION_LETTERS[MAX_OPTIONS - 1]!;
}
