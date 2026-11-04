import { MIN_STUDENTS_FOR_COHORT_STATS } from '@topsprep/types';
import { describe, expect, it } from 'vitest';
import { buildCohortMastery, type CohortEstimateRow } from './cohort-mastery.util.js';

const MODULES = [
  { code: 'M1', name: 'Software Development' },
  { code: 'M2', name: 'Data Management' },
];
const TOPICS = [
  { id: 't-sql', code: '2.1.1.1', name: 'SQL', moduleCode: 'M2' },
  { id: 't-er', code: '2.1.1.2', name: 'ER modeling', moduleCode: 'M2' },
  { id: 't-algo', code: '1.1.1.1', name: 'Algorithms', moduleCode: 'M1' },
];

/** One estimate per student on a topic, students named `s0`, `s1`, ... */
function rowsFor(topicId: string, estimates: number[]): CohortEstimateRow[] {
  return estimates.map((estimate, index) => ({ userId: `s${index}`, topicId, estimate }));
}

describe('buildCohortMastery', () => {
  it('bands each student on a topic: weak < 55%, building 55–74%, strong ≥ 75%', () => {
    const result = buildCohortMastery(
      rowsFor('t-sql', [0.1, 0.54, 0.55, 0.74, 0.75, 0.99]),
      TOPICS,
      MODULES,
    );

    const sql = result.topics.find((topic) => topic.id === 't-sql');
    expect(sql?.studentCount).toBe(6);
    expect(sql?.bands).toEqual({ weak: 2, building: 2, strong: 2 });
  });

  it('hides the split while fewer than the minimum students are behind it', () => {
    const tooFew = Array.from({ length: MIN_STUDENTS_FOR_COHORT_STATS - 1 }, () => 0.2);
    const result = buildCohortMastery(rowsFor('t-sql', tooFew), TOPICS, MODULES);

    const sql = result.topics.find((topic) => topic.id === 't-sql');
    expect(sql?.studentCount).toBe(tooFew.length);
    expect(sql?.bands).toBeNull();
    expect(result.modules.find((module) => module.code === 'M2')?.bands).toBeNull();
  });

  it('counts a student once per module, banded by their average across its topics', () => {
    // Each student: SQL 0.3 and ER 0.9 → average 0.6 → Building.
    const rows = [
      ...rowsFor('t-sql', [0.3, 0.3, 0.3, 0.3, 0.3]),
      ...rowsFor('t-er', [0.9, 0.9, 0.9, 0.9, 0.9]),
    ];
    const result = buildCohortMastery(rows, TOPICS, MODULES);

    const m2 = result.modules.find((module) => module.code === 'M2');
    expect(m2?.studentCount).toBe(5);
    expect(m2?.bands).toEqual({ weak: 0, building: 5, strong: 0 });
    expect(result.totalStudents).toBe(5);
  });

  it('returns every module and topic in the given order, even without data', () => {
    const result = buildCohortMastery([], TOPICS, MODULES);

    expect(result.totalStudents).toBe(0);
    expect(result.modules.map((module) => module.code)).toEqual(['M1', 'M2']);
    expect(result.topics.map((topic) => topic.id)).toEqual(['t-sql', 't-er', 't-algo']);
    expect(result.modules.every((module) => module.studentCount === 0 && !module.bands)).toBe(true);
  });

  it('ignores estimates on topics outside the given syllabus', () => {
    const result = buildCohortMastery(rowsFor('t-unknown', [0.5]), TOPICS, MODULES);

    expect(result.totalStudents).toBe(0);
  });
});
