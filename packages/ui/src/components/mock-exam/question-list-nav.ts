/** Keys that move focus through the exam's question list (one row per question). */
export const QUESTION_LIST_NAV_KEYS = ['ArrowDown', 'ArrowUp', 'Home', 'End'] as const;

export type QuestionListNavKey = (typeof QUESTION_LIST_NAV_KEYS)[number];

/** Whether a keyboard key is one the question list handles itself. */
export function isQuestionListNavKey(key: string): key is QuestionListNavKey {
  return (QUESTION_LIST_NAV_KEYS as readonly string[]).includes(key);
}

/**
 * @description The row a key press moves focus to in the question list: next/previous (stopping
 * at either end, no wrap-around), or the first/last row. `-1` when the list is empty.
 * @param key - One of `QUESTION_LIST_NAV_KEYS`.
 * @param focused - Position of the focused row among the visible rows; `-1` when none has focus.
 * @param count - How many rows are visible.
 */
export function nextQuestionListIndex(
  key: QuestionListNavKey,
  focused: number,
  count: number,
): number {
  if (count <= 0) return -1;
  switch (key) {
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    case 'ArrowDown':
      return focused < 0 ? 0 : Math.min(count - 1, focused + 1);
    case 'ArrowUp':
      return focused < 0 ? count - 1 : Math.max(0, focused - 1);
  }
}
