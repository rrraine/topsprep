import { describe, expect, it } from 'vitest';
import {
  pickNextItem,
  pickNextItems,
  type RoutingCandidate,
  type RoutingItemType,
  type RoutingState,
} from './item-routing.util.js';

const NOW = new Date('2026-10-10T08:00:00Z');

const item = (
  id: string,
  topicId: string,
  overrides: Partial<RoutingCandidate> = {},
): RoutingCandidate => ({
  id,
  topicId,
  domainCode: 'TECHNOLOGY',
  type: 'MCQ',
  ...overrides,
});

/** A seeded linear-congruential generator — deterministic, but not degenerate like `() => 0`. */
const seeded = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
};

const state = (overrides: Partial<RoutingState> = {}): RoutingState => ({
  estimateByTopicId: new Map(),
  targetMastery: 0.7,
  excludedItemIds: new Set(),
  servedCountByType: new Map(),
  lastAnsweredAtByItemId: new Map(),
  now: NOW,
  random: seeded(42),
  ...overrides,
});

describe('pickNextItem', () => {
  it('returns null once every item has been served', () => {
    expect(pickNextItem([item('a', 't')], state({ excludedItemIds: new Set(['a']) }), 'zen')).toBe(
      null,
    );
  });

  it('rotates the three types equally, skipping types the bank does not have yet', () => {
    const candidates = [
      ...['m1', 'm2', 'm3'].map((id) => item(id, 't', { type: 'MCQ' })),
      ...['s1', 's2', 's3'].map((id) => item(id, 't', { type: 'SHORT_ANSWER' })),
      // no DESCRIPTION items imported yet
    ];

    const types = pickNextItems(candidates, state(), 'zen', 4).map((picked) => picked.type);

    expect(types).toEqual([
      'MCQ',
      'SHORT_ANSWER',
      'MCQ',
      'SHORT_ANSWER',
    ] satisfies RoutingItemType[]);
  });

  it('works from an MCQ-only bank', () => {
    const picked = pickNextItems([item('a', 't'), item('b', 't')], state(), 'zen', 5);
    expect(picked.map((candidate) => candidate.id).sort()).toEqual(['a', 'b']);
  });

  it('continues the rotation from what the session already served', () => {
    const next = pickNextItem(
      [item('m', 't', { type: 'MCQ' }), item('s', 't', { type: 'SHORT_ANSWER' })],
      state({ servedCountByType: new Map([['MCQ', 1]]) }),
      'zen',
    );
    expect(next?.type).toBe('SHORT_ANSWER');
  });

  it('prefers an item the student has not seen this week', () => {
    const recent = new Map([['seen', new Date(NOW.getTime() - 2 * 24 * 60 * 60 * 1000)]]);

    const next = pickNextItem(
      [item('seen', 't'), item('fresh', 't')],
      state({ lastAnsweredAtByItemId: recent }),
      'topic',
    );

    expect(next?.id).toBe('fresh');
  });

  it('routes Zen toward the weaker domain and topic most of the time, but not always', () => {
    const candidates = [
      ...Array.from({ length: 50 }, (_, index) => item(`w${index}`, 'weak')),
      ...Array.from({ length: 50 }, (_, index) =>
        item(`s${index}`, 'strong', { domainCode: 'BUSINESS_STRATEGY' }),
      ),
    ];
    const routing = state({
      estimateByTopicId: new Map([
        ['weak', 0.2],
        ['strong', 0.9],
      ]),
      random: seeded(7),
    });

    const picked = pickNextItems(candidates, routing, 'zen', 60);
    const weakShare = picked.filter((candidate) => candidate.topicId === 'weak').length / 60;

    expect(weakShare).toBeGreaterThan(0.75);
    expect(weakShare).toBeLessThan(1);
  });

  it('never repeats an item within a batch', () => {
    const candidates = Array.from({ length: 10 }, (_, index) => item(`i${index}`, `t${index % 3}`));
    const ids = pickNextItems(candidates, state(), 'zen', 10).map((candidate) => candidate.id);
    expect(new Set(ids).size).toBe(10);
  });
});
