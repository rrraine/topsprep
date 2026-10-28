import type { MasteryBandCounts, StudentMasteryTopic } from '@topsprep/types';

/** Weak / Building / Strong as whole percents of the students behind a split. */
export interface MasteryShares {
  weak: number;
  building: number;
  strong: number;
  /** Students behind the split. */
  total: number;
}

/**
 * @description Converts band counts to percents (rounded for display). The bar uses the same
 * numbers, so its segment widths always match the labels.
 * @param bands - Student counts per band.
 */
export function toShares(bands: MasteryBandCounts): MasteryShares {
  const total = bands.weak + bands.building + bands.strong;
  if (total === 0) return { weak: 0, building: 0, strong: 0, total };
  const percent = (count: number): number => Math.round((count / total) * 100);
  return {
    weak: percent(bands.weak),
    building: percent(bands.building),
    strong: percent(bands.strong),
    total,
  };
}

/** A topic whose split is shown (enough students), with its shares. */
export interface RankedTopic {
  topic: StudentMasteryTopic;
  shares: MasteryShares;
}

/**
 * @description Topics with a visible split, most-weak first. Ties go to the topic more students
 * practiced, since that weakness affects more people.
 * @param topics - Topics to rank; ones without `bands` are left out.
 */
export function rankByWeakness(topics: StudentMasteryTopic[]): RankedTopic[] {
  return topics
    .filter((topic): topic is StudentMasteryTopic & { bands: MasteryBandCounts } => !!topic.bands)
    .map((topic) => ({ topic, shares: toShares(topic.bands) }))
    .sort((a, b) => b.shares.weak - a.shares.weak || b.shares.total - a.shares.total);
}

/**
 * @description The "Most students struggle with" and "Strongest" lists for the All modules view.
 * Only topics where some students are actually weak (or strong) qualify, so an all-Building
 * cohort doesn't fill both lists with 0% rows.
 * @param topics - Every topic in the overview.
 * @param count - How many of each to return.
 */
export function pickHighlights(
  topics: StudentMasteryTopic[],
  count: number,
): { weakest: RankedTopic[]; strongest: RankedTopic[] } {
  const ranked = rankByWeakness(topics);
  return {
    weakest: ranked.filter((entry) => entry.shares.weak > 0).slice(0, count),
    strongest: [...ranked]
      .filter((entry) => entry.shares.strong > 0)
      .sort((a, b) => b.shares.strong - a.shares.strong || b.shares.total - a.shares.total)
      .slice(0, count),
  };
}
