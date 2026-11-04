import {
  MIN_STUDENTS_FOR_COHORT_STATS,
  toMasteryBand,
  type MasteryBandCounts,
  type StudentMasteryModule,
  type StudentMasteryTopic,
} from '@topsprep/types';

/** One student's answer-backed estimate on one topic. */
export interface CohortEstimateRow {
  userId: string;
  topicId: string;
  /** 0–1 `masteryEstimate`. */
  estimate: number;
}

export interface CohortTopicRef {
  id: string;
  code: string;
  name: string;
  moduleCode: string;
}

export interface CohortModuleRef {
  code: string;
  name: string;
}

/** `StudentMasteryOverview` before the Content Bank's per-topic item counts are joined in. */
export interface CohortMastery {
  totalStudents: number;
  modules: StudentMasteryModule[];
  topics: Array<Omit<StudentMasteryTopic, 'itemCount'>>;
}

/**
 * @description Counts each estimate into its Weak / Building / Strong band. Returns `null` when
 * fewer than `MIN_STUDENTS_FOR_COHORT_STATS` students are behind the numbers, so a small group's
 * split is never exposed.
 * @param estimates - One 0–1 estimate per student.
 */
function toBandCounts(estimates: number[]): MasteryBandCounts | null {
  if (estimates.length < MIN_STUDENTS_FOR_COHORT_STATS) return null;
  const counts: MasteryBandCounts = { weak: 0, building: 0, strong: 0 };
  for (const estimate of estimates) counts[toMasteryBand(estimate)] += 1;
  return counts;
}

/**
 * @description Builds the Admin dashboard's cohort-wide strengths and weaknesses. A topic's split
 * bands each student's estimate on that topic. A module's split bands each student by the average
 * of their estimates across the topics they practiced in it, so a student counts once per module
 * however many topics they touched. Every module and topic is returned in the given order, with
 * `bands: null` until enough students are behind it. No per-student data leaves this function.
 * @param rows - Answer-backed estimates (`observationCount > 0`), students only.
 * @param topics - Every syllabus topic with its module code, in syllabus order.
 * @param modules - Every module (syllabus Area), in syllabus order.
 */
export function buildCohortMastery(
  rows: CohortEstimateRow[],
  topics: CohortTopicRef[],
  modules: CohortModuleRef[],
): CohortMastery {
  const moduleOfTopic = new Map(topics.map((topic) => [topic.id, topic.moduleCode]));
  const estimatesByTopic = new Map<string, number[]>();
  // module code → student id → that student's estimates in the module
  const estimatesByModuleStudent = new Map<string, Map<string, number[]>>();
  const students = new Set<string>();

  for (const row of rows) {
    const moduleCode = moduleOfTopic.get(row.topicId);
    if (moduleCode === undefined) continue;
    students.add(row.userId);

    const topicEstimates = estimatesByTopic.get(row.topicId) ?? [];
    topicEstimates.push(row.estimate);
    estimatesByTopic.set(row.topicId, topicEstimates);

    const byStudent = estimatesByModuleStudent.get(moduleCode) ?? new Map<string, number[]>();
    const studentEstimates = byStudent.get(row.userId) ?? [];
    studentEstimates.push(row.estimate);
    byStudent.set(row.userId, studentEstimates);
    estimatesByModuleStudent.set(moduleCode, byStudent);
  }

  return {
    totalStudents: students.size,
    modules: modules.map((module) => {
      const byStudent = estimatesByModuleStudent.get(module.code) ?? new Map<string, number[]>();
      const studentAverages = [...byStudent.values()].map(
        (estimates) => estimates.reduce((sum, value) => sum + value, 0) / estimates.length,
      );
      return {
        code: module.code,
        name: module.name,
        studentCount: studentAverages.length,
        bands: toBandCounts(studentAverages),
      };
    }),
    topics: topics.map((topic) => {
      const estimates = estimatesByTopic.get(topic.id) ?? [];
      return {
        id: topic.id,
        code: topic.code,
        name: topic.name,
        moduleCode: topic.moduleCode,
        studentCount: estimates.length,
        bands: toBandCounts(estimates),
      };
    }),
  };
}
