import type { StudyPlanTopicStatus } from '@topsprep/types';

/** How many topics the Roadmap puts in front of the student at once, absent any exam-date
 *  urgency — also the floor `priorityTopicCountFor` never drops below. */
export const PRIORITY_TOPIC_COUNT = 3;

/** The everyday ceiling `priorityTopicCountFor` scales up to when few study days are left and a
 *  lot of ground is still uncovered — the pace most tight-but-reasonable schedules should land
 *  on (calibrated by assumption, not from real exam statistics — same caveat as
 *  `TARGET_MASTERY_BY_GOAL_LEVEL`). */
export const SOFT_MAX_PRIORITY_TOPIC_COUNT = 6;

/** The absolute ceiling — only reached when the soft cap genuinely isn't enough to cover
 *  everything still uncovered before the exam. A deliberate jump straight to this "aggressive
 *  cram" pace, not a smooth continuation past the soft cap: past this point more topics/session
 *  stops being a realistic ask no matter how tight the deadline. */
export const HARD_MAX_PRIORITY_TOPIC_COUNT = 8;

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
 * How many topics the Roadmap should put in front of the student on each of their own study
 * days, given how many of those study days are left before the exam and how many topics still
 * need work (below target, or never practiced). Keyed off *study* days — not raw calendar days —
 * so a student who only studies 3 days a week gets a faster pace per session than one studying
 * every day, rather than the plan silently assuming every calendar day is usable.
 * Stays at the `PRIORITY_TOPIC_COUNT` floor normally; once fewer study days remain than it would
 * take to cover every such topic at that floor rate, it scales up — enough per session to still
 * reach every weak/not-started topic by exam day — up to the `SOFT_MAX_PRIORITY_TOPIC_COUNT`
 * ceiling. Only once that soft cap genuinely isn't enough to cover everything in time does it
 * jump straight to the `HARD_MAX_PRIORITY_TOPIC_COUNT` aggressive-cram ceiling, rather than
 * climbing smoothly between the two.
 * @param studyDaysUntilExam - Remaining study days before the exam (see
 *   `studyDaysUntilExam` in `student/study-days-remaining.util.ts`); `null` when no exam date is
 *   set — pacing can't key off a date that doesn't exist, so it just returns the floor.
 */
export function priorityTopicCountFor(
  studyDaysUntilExam: number | null,
  topicsNeedingWork: number,
): number {
  if (studyDaysUntilExam === null) return PRIORITY_TOPIC_COUNT;
  // Today still counts as a study session even when it's the only one left (`studyDaysUntilExam === 0`
  // reaching here only via a stale/edge call — `examHasPassed` is what actually zeroes the count out).
  const neededPerSession = Math.ceil(topicsNeedingWork / Math.max(1, studyDaysUntilExam));
  if (neededPerSession <= SOFT_MAX_PRIORITY_TOPIC_COUNT) {
    return Math.max(PRIORITY_TOPIC_COUNT, neededPerSession);
  }
  return HARD_MAX_PRIORITY_TOPIC_COUNT;
}

/** Pacing inputs for `rankRoadmapTopics` — how many of the student's own study days are left
 *  before the exam, and whether the exam date has already fully elapsed. Omitted/defaulted to
 *  the no-exam-date case (always the `PRIORITY_TOPIC_COUNT` floor, never short-circuited), so
 *  existing callers are unaffected. */
export interface RoadmapPacing {
  studyDaysUntilExam: number | null;
  examHasPassed: boolean;
}

const DEFAULT_PACING: RoadmapPacing = { studyDaysUntilExam: null, examHasPassed: false };

/**
 * @description The AI-Guided Study Roadmap's ordering (SRS UC-4.1: weakest-first, re-ranked as
 * mastery updates). Deterministic — the same mastery state always yields the same plan; the AI
 * only writes the reason text for it.
 *
 * 1. **Priority** — up to `priorityTopicCountFor(pacing.studyDaysUntilExam, …)` topics
 *    (`PRIORITY_TOPIC_COUNT` by default, more as study days run short relative to how much is
 *    still uncovered — see `priorityTopicCountFor` — and none at all once `pacing.examHasPassed`),
 *    filled first by
 *    practiced topics below the goal's target, largest gap first (ties: fewer observations
 *    first, since a thinner estimate is less trustworthy, then syllabus order); any remaining
 *    slots go to not-yet-practiced topics in syllabus order. Topics with no published items are
 *    never recommended.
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
  pacing: RoadmapPacing = DEFAULT_PACING,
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

  // Only items-eligible topics (the same ones `pushPriority` below can actually recommend) count
  // toward "still needs work" — a topic with nothing to practice was never going to fill a slot.
  const topicsNeedingWork =
    weak.filter((entry) => entry.topic.itemCount > 0).length +
    notStarted.filter((topic) => topic.itemCount > 0).length;
  const priorityTopicCount = pacing.examHasPassed
    ? 0
    : priorityTopicCountFor(pacing.studyDaysUntilExam, topicsNeedingWork);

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
    if (priorityIds.size >= priorityTopicCount) break;
    if (topic.itemCount > 0) pushPriority(topic, mastery);
  }
  for (const topic of notStarted) {
    if (priorityIds.size >= priorityTopicCount) break;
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
