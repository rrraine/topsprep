import { hashSeed, seededShuffle } from './seeded-shuffle.util.js';

const ITEMS = Array.from({ length: 20 }, (_, index) => `q${index + 1}`);

describe('seededShuffle', () => {
  it('returns the same order for the same seed', () => {
    expect(seededShuffle(ITEMS, 'user-1:1')).toEqual(seededShuffle(ITEMS, 'user-1:1'));
  });

  it('returns a permutation of the input', () => {
    expect([...seededShuffle(ITEMS, 'user-1:1')].sort()).toEqual([...ITEMS].sort());
  });

  it('gives different students different orders', () => {
    const orders = new Set(
      Array.from({ length: 10 }, (_, index) => seededShuffle(ITEMS, `user-${index}:1`).join(',')),
    );
    expect(orders.size).toBeGreaterThan(1);
  });

  it('does not mutate the input', () => {
    const copy = [...ITEMS];
    seededShuffle(ITEMS, 'user-1:1');
    expect(ITEMS).toEqual(copy);
  });
});

describe('hashSeed', () => {
  it('is stable and unsigned 32-bit', () => {
    expect(hashSeed('abc')).toBe(hashSeed('abc'));
    expect(hashSeed('abc')).toBeGreaterThanOrEqual(0);
    expect(hashSeed('abc')).toBeLessThan(2 ** 32);
  });
});
