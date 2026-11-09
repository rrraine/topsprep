import { PRE_ASSESSMENT_PRIOR_CEILING, type TopcitModuleCode } from '@topsprep/types';

/** A syllabus topic's position in the Domain → Section → Subsection → Topic hierarchy — just
 *  enough to measure how close two topics are to each other. */
export interface TopicHierarchyRef {
  id: string;
  subsectionId: string;
  sectionId: string;
  domainCode: TopcitModuleCode;
}

/** One diagnostic item's result, already resolved to the real syllabus topic it tests. */
export interface DiagnosticTopicMatch {
  matchedTopic: TopicHierarchyRef;
  earned: number;
  points: number;
}

/** How much of a matched item's own score a nearby topic keeps, indexed by hierarchy distance
 *  (0 = the exact topic tested, 1 = same Subsection, 2 = same Section). A topic at distance 3+
 *  (same Domain, different Section — or no item in the domain at all) isn't discounted here; the
 *  caller falls back to the domain-wide average instead, since at that remove there's no specific
 *  signal left worth discounting. Chosen 2026-11-10 after review with concrete before/after
 *  numbers (see `CLOSED_DECISIONS.md`). */
export const NEARBY_TOPIC_DECAY: readonly number[] = [1, 0.6, 0.3];

function topicDistance(a: TopicHierarchyRef, b: TopicHierarchyRef): number {
  if (a.id === b.id) return 0;
  if (a.subsectionId === b.subsectionId) return 1;
  if (a.sectionId === b.sectionId) return 2;
  return 3;
}

/**
 * @description A topic's diagnostic-seeded prior: the nearest tested topic's own result (its
 * earned ÷ points ratio scaled to `PRE_ASSESSMENT_PRIOR_CEILING`), discounted by how far away it
 * is (`NEARBY_TOPIC_DECAY`) — so a topic right next to what was actually tested reflects that
 * result, a topic one step further barely does, and a topic in a completely different Section (or
 * a domain with no close match at all) falls back to `domainBlanketPrior` — today's domain-wide
 * average — since nothing nearby was tested. A wrong answer on the nearest topic propagates as a
 * low score at every distance tier the same way a correct one propagates a high score: this never
 * floors back up to the domain average once a nearby match exists.
 */
export function nearestTopicPrior(
  topic: TopicHierarchyRef,
  domainMatches: readonly DiagnosticTopicMatch[],
  domainBlanketPrior: number,
): number {
  let nearestDistance = Infinity;
  let scoresAtNearest: number[] = [];
  for (const match of domainMatches) {
    const distance = topicDistance(topic, match.matchedTopic);
    if (distance >= NEARBY_TOPIC_DECAY.length) continue;
    const score = (match.earned / match.points) * PRE_ASSESSMENT_PRIOR_CEILING;
    if (distance < nearestDistance) {
      nearestDistance = distance;
      scoresAtNearest = [score];
    } else if (distance === nearestDistance) {
      scoresAtNearest.push(score);
    }
  }
  if (nearestDistance === Infinity) return domainBlanketPrior;
  const averaged = scoresAtNearest.reduce((sum, score) => sum + score, 0) / scoresAtNearest.length;
  return NEARBY_TOPIC_DECAY[nearestDistance]! * averaged;
}
