import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TARGET_MASTERY,
  HARD_MAX_PRIORITY_TOPIC_COUNT,
  PRIORITY_TOPIC_COUNT,
  priorityTopicCountFor,
  rankRoadmapTopics,
  SOFT_MAX_PRIORITY_TOPIC_COUNT,
  targetMasteryFor,
  type RoadmapMasteryInput,
} from './roadmap-ranking.util.js';

const topic = (id: string, syllabusOrder: number, itemCount = 10) => ({
  id,
  syllabusOrder,
  itemCount,
});
const mastery = (estimate: number, observationCount = 4): RoadmapMasteryInput => ({
  estimate,
  observationCount,
});

describe('targetMasteryFor', () => {
  it('asks more of a higher goal level and defaults to the middle', () => {
    expect(targetMasteryFor(5)).toBeGreaterThan(targetMasteryFor(1));
    expect(targetMasteryFor(null)).toBe(DEFAULT_TARGET_MASTERY);
    expect(targetMasteryFor(9)).toBe(DEFAULT_TARGET_MASTERY);
  });
});

describe('priorityTopicCountFor', () => {
  it('stays at the floor with no exam date, or when the floor already covers the work', () => {
    expect(priorityTopicCountFor(null, 50)).toBe(PRIORITY_TOPIC_COUNT);
    expect(priorityTopicCountFor(30, 2)).toBe(PRIORITY_TOPIC_COUNT);
  });

  it('scales up enough per day to cover every topic needing work by exam day', () => {
    // 10 topics still need work, 4 days left — 3 topics/day leaves two topics with no day left,
    // so it steps up to 3/day... concretely: ceil(10/4) = 3, already the floor; try a tighter one.
    expect(priorityTopicCountFor(2, 10)).toBe(5); // ceil(10/2) = 5
  });

  it('scales smoothly up to the soft cap of 6', () => {
    expect(SOFT_MAX_PRIORITY_TOPIC_COUNT).toBe(6);
    // 6 study days needed exactly at the soft cap — ceil(6/1) = 6, not bumped to the hard cap.
    expect(priorityTopicCountFor(1, 6)).toBe(6);
  });

  it('jumps straight to the aggressive hard cap of 8 once the soft cap is not enough', () => {
    expect(HARD_MAX_PRIORITY_TOPIC_COUNT).toBe(8);
    // ceil(7/1) = 7, one over the soft cap — jumps to 8, not clamped to 7 or 6.
    expect(priorityTopicCountFor(1, 7)).toBe(8);
    // Still 8 no matter how far past the soft cap the math goes.
    expect(priorityTopicCountFor(1, 50)).toBe(8);
  });

  it('treats an exam that is today (0 days left) as still having one study day', () => {
    expect(priorityTopicCountFor(0, 4)).toBe(4);
  });
});

describe('rankRoadmapTopics', () => {
  it('puts the weakest practiced topics first, then unpracticed, developing, and strong', () => {
    const topics = [
      topic('a', 0),
      topic('b', 1),
      topic('c', 2),
      topic('d', 3),
      topic('e', 4),
      topic('f', 5),
    ];
    const estimates = new Map([
      ['a', mastery(0.9)], // strong at the default 0.7 target
      ['b', mastery(0.2)],
      ['c', mastery(0.5)],
      ['d', mastery(0.35)],
      ['e', mastery(0.6)],
      // f: never practiced
    ]);

    const ranked = rankRoadmapTopics(topics, estimates, null);

    expect(ranked.map((entry) => [entry.topic.id, entry.status, entry.priorityRank])).toEqual([
      ['b', 'priority', 1],
      ['d', 'priority', 2],
      ['c', 'priority', 3],
      ['e', 'developing', null],
      ['f', 'not-started', null],
      ['a', 'strong', null],
    ]);
  });

  it('fills spare priority slots with unpracticed topics in syllabus order', () => {
    const ranked = rankRoadmapTopics(
      [topic('z', 9), topic('x', 1), topic('y', 2), topic('w', 3)],
      new Map([['w', mastery(0.4)]]),
      null,
    );

    expect(
      ranked.filter((entry) => entry.status === 'priority').map((entry) => entry.topic.id),
    ).toEqual(['w', 'x', 'y']);
  });

  it('breaks a tie on estimate by preferring the thinner (less certain) estimate', () => {
    const ranked = rankRoadmapTopics(
      [topic('a', 0), topic('b', 1)],
      new Map([
        ['a', mastery(0.4, 10)],
        ['b', mastery(0.4, 2)],
      ]),
      null,
    );

    expect(ranked[0]?.topic.id).toBe('b');
  });

  it('never recommends a topic with no published items', () => {
    const ranked = rankRoadmapTopics([topic('empty', 0, 0), topic('full', 1)], new Map(), null);

    expect(ranked.find((entry) => entry.topic.id === 'empty')?.status).toBe('not-started');
    expect(ranked.find((entry) => entry.topic.id === 'full')?.status).toBe('priority');
  });

  it('re-ranks as the goal changes — the same estimate is strong for a low goal, weak for a high one', () => {
    const estimates = new Map([['a', mastery(0.65)]]);

    expect(rankRoadmapTopics([topic('a', 0)], estimates, 1)[0]?.status).toBe('strong');
    expect(rankRoadmapTopics([topic('a', 0)], estimates, 5)[0]?.status).toBe('priority');
  });

  it(`caps priorities at ${PRIORITY_TOPIC_COUNT}`, () => {
    const topics = Array.from({ length: 8 }, (_, index) => topic(`t${index}`, index));
    const ranked = rankRoadmapTopics(topics, new Map(), null);

    expect(ranked.filter((entry) => entry.status === 'priority')).toHaveLength(
      PRIORITY_TOPIC_COUNT,
    );
  });

  it('recommends nothing once the exam date has passed, even with plenty still below target', () => {
    const topics = [topic('a', 0), topic('b', 1)];
    const estimates = new Map([
      ['a', mastery(0.1)],
      ['b', mastery(0.2)],
    ]);

    const ranked = rankRoadmapTopics(topics, estimates, null, {
      studyDaysUntilExam: 0,
      examHasPassed: true,
    });

    expect(ranked.filter((entry) => entry.status === 'priority')).toHaveLength(0);
    expect(ranked.map((entry) => entry.status)).toEqual(['developing', 'developing']);
  });

  it('recommends more than the floor per session when study days are short and a lot is still uncovered', () => {
    const topics = Array.from({ length: 8 }, (_, index) => topic(`t${index}`, index));
    // All 8 unpracticed — 2 study days left needs ceil(8/2) = 4/session.
    const ranked = rankRoadmapTopics(topics, new Map(), null, {
      studyDaysUntilExam: 2,
      examHasPassed: false,
    });

    expect(ranked.filter((entry) => entry.status === 'priority')).toHaveLength(4);
  });

  it('ranks a pre-assessment-seeded topic (0 answers) by its estimate, not as not-started', () => {
    const ranked = rankRoadmapTopics(
      [topic('weak-seeded', 1), topic('stronger-seeded', 2)],
      new Map([
        ['weak-seeded', mastery(0.2, 0)],
        ['stronger-seeded', mastery(0.4, 0)],
      ]),
      3,
    );

    expect(ranked.map((entry) => [entry.topic.id, entry.status, entry.estimate])).toEqual([
      ['weak-seeded', 'priority', 0.2],
      ['stronger-seeded', 'priority', 0.4],
    ]);
  });
});
