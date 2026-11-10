import type {
  MockExamBenchmark,
  MockExamBenchmarkGroup,
  MockExamBenchmarkRow,
  MockExamBenchmarkScope,
  StudentDashboardCompetencyProfile,
  StudentDashboardCountdown,
  StudentDashboardGoal,
  StudentDashboardMission,
  StudentDashboardOverview,
  StudentDashboardStreak,
  StudentDashboardWeeklyProgress,
} from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import { STUDENT_DASHBOARD_OVERVIEW_ENDPOINT } from '../app/constants/dashboard.constant';
import { API_BASE_URL } from './env';
import { booleanOrDefault, numberOrDefault, numberOrNull, stringOrNull } from './parse-utils';

const VALID_MODULE_CODES = new Set(['M1', 'M2', 'M3', 'M4']);

const EMPTY_GOAL: StudentDashboardGoal = {
  levelLabel: null,
  currentPoints: null,
  targetPoints: 0,
  pointsToNextLevel: 0,
  scoreChangePoints: null,
  scoreChangeSinceLabel: null,
  masteryProgress: { percent: 0, targetPercent: 0 },
  roughPracticeProgress: 0,
};

const EMPTY_MISSION: StudentDashboardMission = {
  topicId: null,
  domainCode: null,
  moduleLabel: null,
  isPriority: false,
  description: null,
  reasonText: null,
  competencyPercent: null,
  activityCount: 0,
  estimatedMinutes: 0,
};

const EMPTY_WEEKLY_PROGRESS: StudentDashboardWeeklyProgress = {
  daysStudied: 0,
  totalDaysInWeek: 7,
  questionsPracticed: 0,
  accuracyPercent: null,
  days: ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label) => ({ label, active: false })),
  todayLessonsDone: 0,
  todayLessonsPlanned: 0,
};

const EMPTY_COUNTDOWN: StudentDashboardCountdown = {
  days: 0,
  hours: 0,
  minutes: 0,
  examDateLabel: null,
  goalLevelLabel: null,
  examHasPassed: false,
};

const EMPTY_STREAK: StudentDashboardStreak = {
  currentStreakDays: 0,
  activeDaysThisWeek: 0,
  heatmap: Array.from({ length: 7 }, () => Array.from({ length: 7 }, () => 0)),
  hasData: false,
};

const EMPTY_COMPETENCY_PROFILE: StudentDashboardCompetencyProfile = {
  modules: [
    { code: 'M1', label: 'Software Dev', percent: null, baselinePercent: null, status: 'none' },
    { code: 'M2', label: 'Data Management', percent: null, baselinePercent: null, status: 'none' },
    {
      code: 'M3',
      label: 'Systems & Security',
      percent: null,
      baselinePercent: null,
      status: 'none',
    },
    { code: 'M4', label: 'IT Business', percent: null, baselinePercent: null, status: 'none' },
  ],
  // The middle of TOPCIT's goal scale — only shown before the real overview loads.
  targetPercent: 70,
  focusModuleLabel: null,
  strongestModuleLabel: null,
};

/**
 * The all-empty/zero overview this page renders before the backend has any real data, and the
 * shape backend devs should return from `STUDENT_DASHBOARD_OVERVIEW_ENDPOINT` once it exists —
 * every field here already matches `StudentDashboardOverview`, so implementing the endpoint is a
 * matter of populating real values into this same structure rather than inventing a new one.
 */
export const EMPTY_STUDENT_DASHBOARD_OVERVIEW: StudentDashboardOverview = {
  daysUntilExam: null,
  goal: EMPTY_GOAL,
  missions: [],
  hasTakenPreAssessment: false,
  // Unknown (fetch failed) → don't nag with the setup prompt.
  studyPlanConfigured: true,
  weeklyProgress: EMPTY_WEEKLY_PROGRESS,
  countdown: EMPTY_COUNTDOWN,
  streak: EMPTY_STREAK,
  competencyProfile: EMPTY_COMPETENCY_PROFILE,
  benchmark: null,
};

const BENCHMARK_SCOPES: readonly MockExamBenchmarkScope[] = ['all', 'region', 'school'];
const BENCHMARK_STATUSES: readonly MockExamBenchmarkGroup['status'][] = [
  'ready',
  'too-few',
  'not-set',
];

function parseBenchmarkGroup(raw: unknown): MockExamBenchmarkGroup | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Partial<MockExamBenchmarkGroup>;
  if (!value.scope || !BENCHMARK_SCOPES.includes(value.scope)) return null;
  const rows: MockExamBenchmarkRow[] = Array.isArray(value.rows)
    ? value.rows.filter(
        (row): row is MockExamBenchmarkRow =>
          !!row &&
          typeof row.code === 'string' &&
          typeof row.yourPercent === 'number' &&
          typeof row.benchmarkPercent === 'number',
      )
    : [];
  return {
    scope: value.scope,
    label: typeof value.label === 'string' ? value.label : null,
    status: value.status && BENCHMARK_STATUSES.includes(value.status) ? value.status : 'too-few',
    percentile: numberOrDefault(value.percentile, 0),
    sampleSize: numberOrDefault(value.sampleSize, 0),
    curve: Array.isArray(value.curve) ? value.curve.filter((n) => typeof n === 'number') : [],
    rows,
  };
}

function parseBenchmark(raw: unknown): MockExamBenchmark | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Partial<MockExamBenchmark>;
  if (typeof value.yourScore !== 'number') return null;
  const groups = Array.isArray(value.groups)
    ? value.groups
        .map(parseBenchmarkGroup)
        .filter((group): group is MockExamBenchmarkGroup => group !== null)
    : [];
  return { yourScore: value.yourScore, groups };
}

function parseMission(raw: unknown): StudentDashboardMission {
  const mission = (raw ?? {}) as Partial<StudentDashboardMission>;
  return {
    topicId: stringOrNull(mission.topicId),
    domainCode: VALID_MODULE_CODES.has(mission.domainCode as string)
      ? (mission.domainCode as StudentDashboardMission['domainCode'])
      : null,
    moduleLabel: stringOrNull(mission.moduleLabel),
    isPriority: booleanOrDefault(mission.isPriority, EMPTY_MISSION.isPriority),
    description: stringOrNull(mission.description),
    reasonText: stringOrNull(mission.reasonText),
    competencyPercent: numberOrNull(mission.competencyPercent),
    activityCount: numberOrDefault(mission.activityCount, EMPTY_MISSION.activityCount),
    estimatedMinutes: numberOrDefault(mission.estimatedMinutes, EMPTY_MISSION.estimatedMinutes),
  };
}

/**
 * @description Narrows an unknown JSON value to a typed `StudentDashboardOverview`, defaulting
 * any missing or malformed field (down to individual nested fields, not just top-level sections)
 * to its empty/zero equivalent. Keeps the page free of shape checks — every widget can assume it
 * always receives a fully-shaped object and renders its own empty state from `null`/`0` values.
 * @param raw - The parsed JSON body of the dashboard overview response.
 */
function mapDashboardOverviewResponse(raw: unknown): StudentDashboardOverview {
  const body = (raw ?? {}) as Partial<StudentDashboardOverview>;
  const goal: Partial<StudentDashboardGoal> = body.goal ?? {};
  const weeklyProgress: Partial<StudentDashboardWeeklyProgress> = body.weeklyProgress ?? {};
  const countdown: Partial<StudentDashboardCountdown> = body.countdown ?? {};
  const streak: Partial<StudentDashboardStreak> = body.streak ?? {};
  const competencyProfile: Partial<StudentDashboardCompetencyProfile> =
    body.competencyProfile ?? {};

  return {
    daysUntilExam: numberOrNull(body.daysUntilExam),
    goal: {
      levelLabel: stringOrNull(goal.levelLabel),
      currentPoints: numberOrNull(goal.currentPoints),
      targetPoints: numberOrDefault(goal.targetPoints, EMPTY_GOAL.targetPoints),
      pointsToNextLevel: numberOrDefault(goal.pointsToNextLevel, EMPTY_GOAL.pointsToNextLevel),
      scoreChangePoints: numberOrNull(goal.scoreChangePoints),
      scoreChangeSinceLabel: stringOrNull(goal.scoreChangeSinceLabel),
      masteryProgress:
        goal.masteryProgress &&
        typeof goal.masteryProgress.percent === 'number' &&
        typeof goal.masteryProgress.targetPercent === 'number'
          ? {
              percent: goal.masteryProgress.percent,
              targetPercent: goal.masteryProgress.targetPercent,
            }
          : EMPTY_GOAL.masteryProgress,
      roughPracticeProgress: numberOrDefault(
        goal.roughPracticeProgress,
        EMPTY_GOAL.roughPracticeProgress,
      ),
    },
    missions: Array.isArray(body.missions) ? body.missions.map(parseMission) : [],
    hasTakenPreAssessment: booleanOrDefault(
      body.hasTakenPreAssessment,
      EMPTY_STUDENT_DASHBOARD_OVERVIEW.hasTakenPreAssessment,
    ),
    studyPlanConfigured: booleanOrDefault(
      body.studyPlanConfigured,
      EMPTY_STUDENT_DASHBOARD_OVERVIEW.studyPlanConfigured,
    ),
    weeklyProgress: {
      daysStudied: numberOrDefault(weeklyProgress.daysStudied, EMPTY_WEEKLY_PROGRESS.daysStudied),
      totalDaysInWeek: numberOrDefault(
        weeklyProgress.totalDaysInWeek,
        EMPTY_WEEKLY_PROGRESS.totalDaysInWeek,
      ),
      questionsPracticed: numberOrDefault(
        weeklyProgress.questionsPracticed,
        EMPTY_WEEKLY_PROGRESS.questionsPracticed,
      ),
      accuracyPercent: numberOrNull(weeklyProgress.accuracyPercent),
      days: Array.isArray(weeklyProgress.days) ? weeklyProgress.days : EMPTY_WEEKLY_PROGRESS.days,
      todayLessonsDone: numberOrDefault(
        weeklyProgress.todayLessonsDone,
        EMPTY_WEEKLY_PROGRESS.todayLessonsDone,
      ),
      todayLessonsPlanned: numberOrDefault(
        weeklyProgress.todayLessonsPlanned,
        EMPTY_WEEKLY_PROGRESS.todayLessonsPlanned,
      ),
    },
    countdown: {
      days: numberOrDefault(countdown.days, EMPTY_COUNTDOWN.days),
      hours: numberOrDefault(countdown.hours, EMPTY_COUNTDOWN.hours),
      minutes: numberOrDefault(countdown.minutes, EMPTY_COUNTDOWN.minutes),
      examDateLabel: stringOrNull(countdown.examDateLabel),
      goalLevelLabel: stringOrNull(countdown.goalLevelLabel),
      examHasPassed: booleanOrDefault(countdown.examHasPassed, EMPTY_COUNTDOWN.examHasPassed),
    },
    streak: {
      currentStreakDays: numberOrDefault(streak.currentStreakDays, EMPTY_STREAK.currentStreakDays),
      activeDaysThisWeek: numberOrDefault(
        streak.activeDaysThisWeek,
        EMPTY_STREAK.activeDaysThisWeek,
      ),
      heatmap: Array.isArray(streak.heatmap) ? streak.heatmap : EMPTY_STREAK.heatmap,
      hasData: booleanOrDefault(streak.hasData, EMPTY_STREAK.hasData),
    },
    competencyProfile: {
      modules: Array.isArray(competencyProfile.modules)
        ? competencyProfile.modules.map((module) => ({
            ...module,
            percent: numberOrNull(module.percent),
            baselinePercent: numberOrNull(module.baselinePercent),
          }))
        : EMPTY_COMPETENCY_PROFILE.modules,
      targetPercent: numberOrDefault(
        competencyProfile.targetPercent,
        EMPTY_COMPETENCY_PROFILE.targetPercent,
      ),
      focusModuleLabel: stringOrNull(competencyProfile.focusModuleLabel),
      strongestModuleLabel: stringOrNull(competencyProfile.strongestModuleLabel),
    },
    benchmark: parseBenchmark(body.benchmark),
  };
}

/**
 * @description Fetches the Student dashboard overview (goal progress, today's mission, weekly
 * progress, exam countdown, streak, and TOPCIT competency profile) from the backend. Never
 * throws on a missing/malformed payload — callers get a fully-shaped, empty-valued
 * `StudentDashboardOverview` instead, so the page can render every widget's own empty state. It
 * still throws on a network failure or non-OK response (including the expected 404 until
 * `student/dashboard/overview` is implemented), since those are distinct from "the backend has
 * no data yet".
 * @param signal - Optional `AbortSignal` to cancel the request, e.g. on component unmount.
 */
export async function fetchStudentDashboardOverview(
  signal?: AbortSignal,
): Promise<StudentDashboardOverview> {
  const response = await authorizedFetch(`${API_BASE_URL}${STUDENT_DASHBOARD_OVERVIEW_ENDPOINT}`, {
    credentials: 'include',
    headers: { ...authHeader() },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch dashboard overview: ${response.status}`);
  }

  const raw: unknown = await response.json();
  return mapDashboardOverviewResponse(raw);
}
