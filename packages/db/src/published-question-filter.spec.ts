import { describe, expect, it } from 'vitest';
import { POOL_QUESTION_FILTER, PUBLISHED_QUESTION_FILTER } from './published-question-filter.js';

describe('POOL_QUESTION_FILTER', () => {
  it('is the published filter plus "not on the simulation paper"', () => {
    expect(POOL_QUESTION_FILTER).toEqual({
      questionItem: { isNot: null },
      simulationExamItem: { is: null },
    });
  });

  it('leaves PUBLISHED_QUESTION_FILTER untouched so id-based lookups still serve simulation items', () => {
    expect(PUBLISHED_QUESTION_FILTER).toEqual({ questionItem: { isNot: null } });
    expect(PUBLISHED_QUESTION_FILTER).not.toHaveProperty('simulationExamItem');
  });
});
