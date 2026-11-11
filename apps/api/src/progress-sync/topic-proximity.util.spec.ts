import { describe, expect, it } from 'vitest';
import {
  NEARBY_TOPIC_DECAY,
  nearestTopicPrior,
  type TopicHierarchyRef,
} from './topic-proximity.util.js';

function topic(
  id: string,
  subsectionId: string,
  sectionId: string,
  domainCode: TopicHierarchyRef['domainCode'] = 'M1',
): TopicHierarchyRef {
  return { id, subsectionId, sectionId, domainCode };
}

describe('nearestTopicPrior', () => {
  const tested = topic('t-sql', 'sub-sql', 'sec-db');

  it('uses the full ceiling-scaled score for the exact topic tested', () => {
    // 5/5 correct, scaled to the 0.25 ceiling: 1.0 * 0.25 = 0.25
    const matches = [{ matchedTopic: tested, earned: 5, points: 5 }];
    expect(nearestTopicPrior(tested, matches, 0.1)).toBeCloseTo(0.25, 10);
  });

  it('propagates a wrong answer at the exact topic as exactly 0, not the domain floor', () => {
    const matches = [{ matchedTopic: tested, earned: 0, points: 5 }];
    expect(nearestTopicPrior(tested, matches, 0.1)).toBe(0);
  });

  it('discounts a same-subsection neighbor by the distance-1 weight', () => {
    const neighbor = topic('t-ddl', 'sub-sql', 'sec-db');
    const matches = [{ matchedTopic: tested, earned: 5, points: 5 }];
    // 1.0 * 0.25 * NEARBY_TOPIC_DECAY[1]
    expect(nearestTopicPrior(neighbor, matches, 0.1)).toBeCloseTo(
      0.25 * NEARBY_TOPIC_DECAY[1]!,
      10,
    );
  });

  it('discounts a same-section-different-subsection topic by the distance-2 weight', () => {
    const farther = topic('t-optimize', 'sub-query-apps', 'sec-db');
    const matches = [{ matchedTopic: tested, earned: 5, points: 5 }];
    expect(nearestTopicPrior(farther, matches, 0.1)).toBeCloseTo(0.25 * NEARBY_TOPIC_DECAY[2]!, 10);
  });

  it('falls back to the domain-blanket prior for a topic in a different section entirely', () => {
    const distant = topic('t-transactions', 'sub-concurrency', 'sec-operations');
    const matches = [{ matchedTopic: tested, earned: 5, points: 5 }];
    expect(nearestTopicPrior(distant, matches, 0.1)).toBe(0.1);
  });

  it('falls back to the domain-blanket prior when no item in the domain matched anything', () => {
    expect(nearestTopicPrior(tested, [], 0.1)).toBe(0.1);
  });

  it('averages tied matches at the same nearest distance', () => {
    const otherExactMatch = topic('t-sql', 'sub-sql', 'sec-db'); // same topic, second item
    const matches = [
      { matchedTopic: tested, earned: 5, points: 5 }, // 0.25
      { matchedTopic: otherExactMatch, earned: 0, points: 5 }, // 0
    ];
    // mean(0.25, 0) * decay[0] (1.0) = 0.125
    expect(nearestTopicPrior(tested, matches, 0.1)).toBeCloseTo(0.125, 10);
  });

  it('prefers the nearest distance over a farther one, ignoring the farther match entirely', () => {
    const neighbor = topic('t-ddl', 'sub-sql', 'sec-db');
    const matches = [
      { matchedTopic: tested, earned: 5, points: 5 }, // distance 0 from `tested` itself
      { matchedTopic: neighbor, earned: 0, points: 5 }, // distance 0 from `neighbor`, distance 1 from `tested`
    ];
    // Evaluated at `tested`: distance 0 to itself wins outright over the neighbor's distance 1.
    expect(nearestTopicPrior(tested, matches, 0.1)).toBeCloseTo(0.25, 10);
  });
});
