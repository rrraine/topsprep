import { Prisma, SessionMode } from '@topsprep/db';
import { describe, expect, it } from 'vitest';
import { sessionSeriesWhere } from './progress-sync.service.js';

describe('sessionSeriesWhere', () => {
  it('numbers Zen and Mock Exam over their whole mode', () => {
    expect(sessionSeriesWhere(SessionMode.ZEN, null)).toEqual({});
    expect(sessionSeriesWhere(SessionMode.MOCK_EXAM, null)).toEqual({});
  });

  it('numbers a simulation run among simulation runs only', () => {
    expect(sessionSeriesWhere(SessionMode.TARGETED, { simulationExamId: 'exam_1' })).toEqual({
      config: { path: ['simulationExamId'], not: Prisma.DbNull },
    });
  });

  it('numbers a Playground run among Playground runs only', () => {
    expect(sessionSeriesWhere(SessionMode.TARGETED, { practicalOnly: true })).toEqual({
      config: { path: ['practicalOnly'], equals: true },
    });
  });

  it('numbers plain Practice excluding simulation and Playground runs', () => {
    const where = sessionSeriesWhere(SessionMode.TARGETED, { subtopicIds: [] });
    expect(JSON.stringify(where)).toContain('simulationExamId');
    expect(JSON.stringify(where)).toContain('practicalOnly');
  });
});
