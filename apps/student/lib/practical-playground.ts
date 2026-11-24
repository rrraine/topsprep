import type { PracticeConfig } from '@topsprep/types';

/**
 * @description The `PracticeConfig` a Practical Playground session starts with: a TARGETED
 * session over the whole bank (no domain/subtopic scope), critical-thinking items only, limited
 * to published practical (diagram/code) questions via `practicalOnly`. The backend returns 400
 * "No practical questions are available yet" when no such question exists.
 */
export function buildPracticalPlaygroundConfig(): PracticeConfig {
  return {
    domain: '',
    subtopicIds: [],
    types: ['critical-thinking'],
    count: 3,
    timeLimitMin: 0,
    check: 'each',
    practicalOnly: true,
  };
}
