import { MOCK_EXAM_BENCHMARK_MIN_GROUP_SIZE } from '@topsprep/types';
import { describe, expect, it } from 'vitest';
import { buildBenchmark, type BenchmarkReport } from './mock-exam-benchmark.util.js';

function report(overrides: Partial<BenchmarkReport> = {}): BenchmarkReport {
  return {
    projectedScore: 500,
    subjects: [{ code: 'M1', percent: 50 }],
    schoolId: null,
    schoolName: null,
    region: null,
    ...overrides,
  };
}

function others(count: number, overrides: Partial<BenchmarkReport> = {}): BenchmarkReport[] {
  return Array.from({ length: count }, () => report(overrides));
}

describe('buildBenchmark', () => {
  it('always returns the all, region and school groups, in that order', () => {
    const result = buildBenchmark(report(), others(1));
    expect(result.groups.map((group) => group.scope)).toEqual(['all', 'region', 'school']);
  });

  it('marks region and school "not-set" when the student has not entered them', () => {
    const [, region, school] = buildBenchmark(report(), others(10)).groups;
    expect(region).toMatchObject({ status: 'not-set', label: null, rows: [], curve: [] });
    expect(school).toMatchObject({ status: 'not-set', label: null });
  });

  it('shows "All users" from the first other student but marks it "too-few" with none', () => {
    expect(buildBenchmark(report(), []).groups[0]?.status).toBe('too-few');
    expect(buildBenchmark(report(), others(1)).groups[0]).toMatchObject({
      status: 'ready',
      label: 'All users',
      sampleSize: 1,
    });
  });

  it('withholds a region group’s numbers until it reaches the minimum size', () => {
    const own = report({ region: 'VII' });
    const almost = buildBenchmark(own, [
      ...others(MOCK_EXAM_BENCHMARK_MIN_GROUP_SIZE - 1, { region: 'VII' }),
      ...others(10, { region: 'NCR' }),
    ]).groups[1];
    expect(almost).toMatchObject({
      status: 'too-few',
      label: 'Region VII – Central Visayas',
      sampleSize: 0,
      percentile: 0,
      rows: [],
    });

    const enough = buildBenchmark(own, [
      ...others(MOCK_EXAM_BENCHMARK_MIN_GROUP_SIZE, { region: 'VII' }),
      ...others(10, { region: 'NCR' }),
    ]).groups[1];
    expect(enough).toMatchObject({
      status: 'ready',
      sampleSize: MOCK_EXAM_BENCHMARK_MIN_GROUP_SIZE,
    });
  });

  it('groups by schoolId (the School table is already the canonical dedupe), labeled by schoolName', () => {
    const own = report({
      projectedScore: 600,
      schoolId: 'school_1',
      schoolName: 'Cebu Institute of Technology',
    });
    const school = buildBenchmark(own, [
      ...others(3, {
        schoolId: 'school_1',
        schoolName: 'Cebu Institute of Technology',
        projectedScore: 400,
      }),
      ...others(2, {
        schoolId: 'school_1',
        schoolName: 'Cebu Institute of Technology',
        projectedScore: 800,
      }),
      ...others(10, { schoolId: 'school_2', schoolName: 'Another School' }),
    ]).groups[2];

    expect(school?.label).toBe('Cebu Institute of Technology');
    expect(school?.sampleSize).toBe(5);
    // 600 is at or above the three 400s, below the two 800s → 3 of 5.
    expect(school?.percentile).toBe(60);
  });
});
