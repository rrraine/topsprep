import { describe, expect, it } from 'vitest';
import { buildPracticalPlaygroundConfig } from './practical-playground';

describe('buildPracticalPlaygroundConfig', () => {
  it('returns the practical-only targeted config', () => {
    expect(buildPracticalPlaygroundConfig()).toEqual({
      domain: '',
      subtopicIds: [],
      types: ['critical-thinking'],
      count: 3,
      timeLimitMin: 0,
      check: 'each',
      practicalOnly: true,
    });
  });

  it('returns a fresh object each call', () => {
    expect(buildPracticalPlaygroundConfig()).not.toBe(buildPracticalPlaygroundConfig());
  });
});
