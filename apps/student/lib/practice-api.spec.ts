import { describe, expect, it, vi } from 'vitest';

vi.mock('./env', () => ({ API_BASE_URL: 'http://localhost' }));

import { isValidRecentSession } from './practice-api';

const row = {
  id: 's1',
  label: 'Invented session',
  scoreLabel: '50%',
  dateLabel: 'Today',
  timeLabel: '9:00 AM',
  questionCount: 4,
  accuracyPercent: 50,
  href: '/sessions/s1/results',
};

describe('isValidRecentSession', () => {
  it.each(['Zen Mode', 'Practice', 'Mock Exam', 'Practical Playground', 'TOPCIT Simulation Exam'])(
    'keeps a %s row',
    (mode) => {
      expect(isValidRecentSession({ ...row, mode })).toBe(true);
    },
  );

  it('drops an unknown mode', () => {
    expect(isValidRecentSession({ ...row, mode: 'Mystery' })).toBe(false);
  });
});
