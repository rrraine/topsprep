import {
  DESCRIPTIVE_RUBRIC,
  type StaticRubricCriterion,
} from '../constants/grading-rubric.constant.js';
import type { ContentBankItemContent } from '../interfaces/content-bank-item.interface.js';
import type { RubricQualityLevel } from '../interfaces/item-grading.interface.js';

const RUBRIC_QUALITY_LEVELS: readonly RubricQualityLevel[] = [
  'excellent',
  'satisfactory',
  'unsatisfactory',
  'poor',
  'incorrect',
];

/** Sum of every criterion's `weightPercent` — a valid rubric sums to exactly 100. */
export function rubricWeightSum(rubric: readonly StaticRubricCriterion[]): number {
  return rubric.reduce((sum, criterion) => sum + criterion.weightPercent, 0);
}

/** A criterion is complete once it has a label, a positive weight, and every one of the 5
 *  quality-level descriptions filled in — the AI has nothing to grade against otherwise. */
export function isRubricCriterionComplete(criterion: StaticRubricCriterion): boolean {
  return (
    criterion.label.trim().length > 0 &&
    Number.isFinite(criterion.weightPercent) &&
    criterion.weightPercent > 0 &&
    RUBRIC_QUALITY_LEVELS.every((level) => criterion.levels[level]?.trim().length > 0)
  );
}

/** Whether a whole rubric is submittable: at least one criterion, every criterion complete, and
 *  weights summing to exactly 100 — the single rule shared by the admin form and the API, so
 *  "complete" can't drift between client and server. */
export function isRubricValid(rubric: readonly StaticRubricCriterion[]): boolean {
  return (
    rubric.length > 0 && rubric.every(isRubricCriterionComplete) && rubricWeightSum(rubric) === 100
  );
}

/** A stable, readable id for a new criterion row, derived from its label and de-duplicated
 *  against the rubric's existing ids (`-2`, `-3`, …) — generated once when the row is created,
 *  never recomputed as the label is edited, since the AI matches its graded output back to this
 *  id. */
export function slugifyRubricCriterionId(label: string, existingIds: readonly string[]): string {
  const base =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'criterion';
  if (!existingIds.includes(base)) return base;
  let suffix = 2;
  while (existingIds.includes(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}

/** Whether `rubric` differs from the live default — used to decide whether an admin's untouched
 *  rubric should be sent at all (omitting it keeps the DB's `null` = "use the live default"
 *  fallback as the primary path for every question that never customized its rubric). */
export function isRubricCustomized(
  rubric: readonly StaticRubricCriterion[],
  defaultRubric: readonly StaticRubricCriterion[] = DESCRIPTIVE_RUBRIC,
): boolean {
  return JSON.stringify(rubric) !== JSON.stringify(defaultRubric);
}

/** The applicable rubric for a Description/non-practical Critical Thinking item's content — its
 *  own stored custom rubric if it has one, else the live default; `null` for every other content
 *  shape (MCQ, Short Answer, or a practical diagram/code Critical Thinking item), which has no
 *  per-question customizable rubric to preview. Shared by every admin surface that previews or
 *  edits a question's rubric (Content Bank's View/Edit modals, the Review Queue). */
export function rubricForContent(content: ContentBankItemContent): StaticRubricCriterion[] | null {
  if (content.type === 'description') {
    return (content.description.rubric ?? DESCRIPTIVE_RUBRIC) as StaticRubricCriterion[];
  }
  if (content.type === 'critical-thinking' && !content.practicalKind) {
    return (content.criticalThinking.rubric ?? DESCRIPTIVE_RUBRIC) as StaticRubricCriterion[];
  }
  return null;
}
