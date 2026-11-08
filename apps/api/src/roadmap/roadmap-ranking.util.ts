import type { StudyPlanTopicStatus } from '@topsprep/types';

/** How many topics the Roadmap puts in front of the student at once. */
export const PRIORITY_TOPIC_COUNT = 3;

/** Rough study time per recommended topic — about ten practice items at ~2 minutes each. */
export const ESTIMATED_MINUTES_PER_TOPIC = 20;

/**
 * Mastery a topic should reach for the student's goal level (TOPCIT's 1–5 scale) — a higher goal
 * asks for a higher estimate before a topic counts as `strong`. Calibrated by assumption, not from
 * real exam statistics (design rule #2); revisit once pilot response data exists.
 */
export const TARGET_MASTERY_BY_GOAL_LEVEL: Record<number, number> = {
  1: 0.5,
  2: 0.6,
  3: 0.7,
  4: 0.8,
  5: 0.9,
};

/** Used until the student picks a goal level during onboarding — the middle of the scale. */
export const DEFAULT_TARGET_MASTERY = 0.7;

export interface RoadmapTopicInput {
  id: string;
  syllabusOrder: number;
  /** Published items available to practice — a topic with none can't be recommended. */
  itemCount: number;
}

export interface RoadmapMasteryInput {
  estimate: number;
  observationCount: number;
}

export interface RankedRoadmapTopic<T extends RoadmapTopicInput> {
  topic: T;
  status: StudyPlanTopicStatus;
  /** `null` until the student has a gradable answer on this topic. */
  estimate: number | null;
  observationCount: number;
  /** 1-based position among `priority` topics, else `null`. */
  priorityRank: number | null;
}

export function targetMasteryFor(goalCompetencyLevel: number | null): number {
  return (
    (goalCompetencyLevel !== null
      ? TARGET_MASTERY_BY_GOAL_LEVEL[goalCompetencyLevel]
      : undefined) ?? DEFAULT_TARGET_MASTERY
  );
}

/**
 * @description The AI-Guided Study Roadmap's ordering (SRS UC-4.1: weakest-first, re-ranked as
 * mastery updates). Deterministic — the same mastery state always yields the same plan; the AI
 * only writes the reason text for it.
 *
 * 1. **Priority** — up to `PRIORITY_TOPIC_COUNT` topics, filled first by practiced topics below
 *    the goal's target, largest gap first (ties: fewer observations first, since a thinner
 *    estimate is less trustworthy, then syllabus order); any remaining slots go to not-yet-
 *    practiced topics in syllabus order. Topics with no published items are never recommended.
 * 2. **Developing** — the rest of the below-target topics, same ordering.
 * 3. **Not started** — syllabus order.
 * 4. **Strong** — at or above target, syllabus order (kept in the list for review).
 *
 * Compares the student only to their own target and history — never to anyone else (rule #1).
 */
export function rankRoadmapTopics<T extends RoadmapTopicInput>(
  topics: T[],
  masteryByTopicId: Map<string, RoadmapMasteryInput>,
  goalCompetencyLevel: number | null,
): RankedRoadmapTopic<T>[] {
  const target = targetMasteryFor(goalCompetencyLevel);
  const bySyllabus = (a: T, b: T): number => a.syllabusOrder - b.syllabusOrder;

  const weak: Array<{ topic: T; mastery: RoadmapMasteryInput }> = [];
  const notStarted: T[] = [];
  const strong: Array<{ topic: T; mastery: RoadmapMasteryInput }> = [];

  for (const topic of topics) {
    const mastery = masteryByTopicId.get(topic.id);
    // A row with 0 answers is a pre-assessment-seeded estimate — real data, ranked by its value.
    if (!mastery) notStarted.push(topic);
    else if (mastery.estimate >= target) strong.push({ topic, mastery });
    else weak.push({ topic, mastery });
  }

  // One shared target, so the lowest estimate is the largest gap.
  weak.sort(
    (a, b) =>
      a.mastery.estimate - b.mastery.estimate ||
      a.mastery.observationCount - b.mastery.observationCount ||
      bySyllabus(a.topic, b.topic),
  );
  notStarted.sort(bySyllabus);
  strong.sort((a, b) => bySyllabus(a.topic, b.topic));

  const ranked: RankedRoadmapTopic<T>[] = [];
  const priorityIds = new Set<string>();
  const pushPriority = (topic: T, mastery: RoadmapMasteryInput | undefined): void => {
    priorityIds.add(topic.id);
    ranked.push({
      topic,
      status: 'priority',
      estimate: mastery ? mastery.estimate : null,
      observationCount: mastery?.observationCount ?? 0,
      priorityRank: priorityIds.size,
    });
  };

  for (const { topic, mastery } of weak) {
    if (priorityIds.size >= PRIORITY_TOPIC_COUNT) break;
    if (topic.itemCount > 0) pushPriority(topic, mastery);
  }
  for (const topic of notStarted) {
    if (priorityIds.size >= PRIORITY_TOPIC_COUNT) break;
    if (topic.itemCount > 0) pushPriority(topic, undefined);
  }

  for (const { topic, mastery } of weak) {
    if (priorityIds.has(topic.id)) continue;
    ranked.push({
      topic,
      status: 'developing',
      estimate: mastery.estimate,
      observationCount: mastery.observationCount,
      priorityRank: null,
    });
  }
  for (const topic of notStarted) {
    if (priorityIds.has(topic.id)) continue;
    ranked.push({
      topic,
      status: 'not-started',
      estimate: null,
      observationCount: 0,
      priorityRank: null,
    });
  }
  for (const { topic, mastery } of strong) {
    ranked.push({
      topic,
      status: 'strong',
      estimate: mastery.estimate,
      observationCount: mastery.observationCount,
      priorityRank: null,
    });
  }
  return ranked;
}
