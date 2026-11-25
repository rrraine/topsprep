import type { StudentPracticeItem } from '@topsprep/types';

/**
 * @description Stamps a served simulation item with the original TOPCIT question number and part
 * it sits under, so the client can group parts ("Question 19, Part 2"). Returns the item unchanged
 * when there is no slot. Carries no answer information. Pure.
 */
export function withPaperSlot(
  item: StudentPracticeItem,
  slot?: { displayNumber: number; partNumber: number | null },
): StudentPracticeItem {
  if (!slot) return item;
  return { ...item, displayNumber: slot.displayNumber, partNumber: slot.partNumber };
}

/**
 * @description Re-states a served item's worth as its simulation-paper points — `maxPoints`, and
 * the `totalScore` Critical Thinking/Diagram/Code items display — so the client shows the paper
 * value, never the question's own fixed points. Returns the item unchanged when there is no
 * override. Pure.
 */
export function withPaperPoints(item: StudentPracticeItem, points?: number): StudentPracticeItem {
  if (points === undefined) return item;
  const content =
    'totalScore' in item.content ? { ...item.content, totalScore: points } : item.content;
  return { ...item, maxPoints: points, content };
}
