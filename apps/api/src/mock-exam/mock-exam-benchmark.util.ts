import {
  MOCK_EXAM_BENCHMARK_MIN_GROUP_SIZE,
  MOCK_EXAM_SUBJECTS,
  MOCK_EXAM_TOTAL_POINTS,
  phRegionLabel,
  type MockExamBenchmark,
  type MockExamBenchmarkGroup,
  type MockExamBenchmarkRow,
  type MockExamBenchmarkScope,
} from '@topsprep/types';

/** Buckets in the Benchmark distribution curve, evenly spread over 0–1000. */
const BENCHMARK_CURVE_BUCKETS = 12;

/** One subject's percent from a report's stored `perDomainBreakdown`. */
export interface BenchmarkSubjectPercent {
  code: string;
  percent: number;
}

/** A student's latest Mock Exam report, with the school/region it's grouped by. `schoolName` is
 *  only for the group's display label — grouping itself is by `schoolId` equality, not text. */
export interface BenchmarkReport {
  projectedScore: number;
  subjects: BenchmarkSubjectPercent[];
  schoolId: string | null;
  schoolName: string | null;
  region: string | null;
}

const ALL_USERS_LABEL = 'All users';

function emptyGroup(
  scope: MockExamBenchmarkScope,
  label: string | null,
  status: 'too-few' | 'not-set',
): MockExamBenchmarkGroup {
  return { scope, label, status, percentile: 0, sampleSize: 0, curve: [], rows: [] };
}

/** Percentile, curve and M1–M4 averages of `others` against `own` — the numbers of a ready group. */
function readyGroup(
  scope: MockExamBenchmarkScope,
  label: string,
  own: BenchmarkReport,
  others: readonly BenchmarkReport[],
): MockExamBenchmarkGroup {
  const scores = others.map((report) => report.projectedScore);
  const atOrBelow = scores.filter((score) => score <= own.projectedScore).length;

  const curve = Array.from({ length: BENCHMARK_CURVE_BUCKETS }, () => 0);
  for (const score of scores) {
    const bucket = Math.min(
      BENCHMARK_CURVE_BUCKETS - 1,
      Math.floor((score / MOCK_EXAM_TOTAL_POINTS) * BENCHMARK_CURVE_BUCKETS),
    );
    curve[bucket] = (curve[bucket] ?? 0) + 1;
  }

  const rows: MockExamBenchmarkRow[] = MOCK_EXAM_SUBJECTS.map((subject) => {
    const ownPercent = own.subjects.find((entry) => entry.code === subject.code)?.percent;
    const otherPercents = others
      .map((report) => report.subjects.find((entry) => entry.code === subject.code)?.percent)
      .filter((percent): percent is number => percent !== undefined);
    return {
      code: subject.code,
      name: subject.name,
      yourPercent: Math.round(ownPercent ?? 0),
      benchmarkPercent:
        otherPercents.length === 0
          ? 0
          : Math.round(
              otherPercents.reduce((sum, percent) => sum + percent, 0) / otherPercents.length,
            ),
    };
  });

  return {
    scope,
    label,
    status: 'ready',
    percentile: Math.round((atOrBelow / scores.length) * 100),
    sampleSize: scores.length,
    curve,
    rows,
  };
}

/** A group from the `others` that pass `belongs`, or the right empty state. */
function groupOf(
  scope: MockExamBenchmarkScope,
  label: string | null,
  own: BenchmarkReport,
  others: readonly BenchmarkReport[],
  belongs: (report: BenchmarkReport) => boolean,
  minSize: number,
): MockExamBenchmarkGroup {
  if (label === null) return emptyGroup(scope, null, 'not-set');
  const members = others.filter(belongs);
  if (members.length < minSize) return emptyGroup(scope, label, 'too-few');
  return readyGroup(scope, label, own, members);
}

/**
 * @description The Dashboard Benchmark tab from the student's own latest report and every other
 * student's latest one: an "All users" group, plus "My region" and "My school" groups of the
 * others who share the student's region code / `schoolId` — the FK to the admin-curated `School`
 * table is already the canonical grouping key, so no text normalization happens here (unlike
 * before the School table existed). Region and school groups need
 * `MOCK_EXAM_BENCHMARK_MIN_GROUP_SIZE` members before showing numbers; "All users" needs one.
 * Pure — the service does the Prisma reads.
 * @param own - The student's latest report, with their own school/region.
 * @param others - Every other student's latest report (one per student).
 */
export function buildBenchmark(
  own: BenchmarkReport,
  others: readonly BenchmarkReport[],
): MockExamBenchmark {
  return {
    yourScore: own.projectedScore,
    groups: [
      groupOf('all', ALL_USERS_LABEL, own, others, () => true, 1),
      groupOf(
        'region',
        phRegionLabel(own.region),
        own,
        others,
        (report) => report.region === own.region,
        MOCK_EXAM_BENCHMARK_MIN_GROUP_SIZE,
      ),
      groupOf(
        'school',
        own.schoolId ? own.schoolName : null,
        own,
        others,
        (report) => report.schoolId !== null && report.schoolId === own.schoolId,
        MOCK_EXAM_BENCHMARK_MIN_GROUP_SIZE,
      ),
    ],
  };
}
