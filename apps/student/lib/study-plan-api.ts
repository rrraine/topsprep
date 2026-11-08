import type {
  StudyPlanLesson,
  StudyPlanModuleSummary,
  StudyPlanOverview,
  StudyPlanPreferences,
  StudyPlanPriority,
  StudyPlanTopic,
  StudyPlanWeeklyFocusSegment,
} from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import {
  STUDY_PLAN_OVERVIEW_ENDPOINT,
  STUDY_PLAN_UPDATE_ENDPOINT,
} from '../app/constants/study-plan.constant';
import { API_BASE_URL } from './env';
import { numberOrDefault, numberOrNull, stringOrNull } from './parse-utils';

const VALID_MODULE_CODES = new Set(['M1', 'M2', 'M3', 'M4']);
const VALID_TOPIC_STATUSES = new Set(['not-started', 'developing', 'strong', 'priority']);

/**
 * @description Type guard for one `moduleSummaries` entry. A malformed entry is dropped rather
 * than partially rendered, same reasoning as `isValidRecentSession` in `practice-api.ts`.
 * @param value - One element of the raw `moduleSummaries` array.
 */
function isValidModuleSummary(value: unknown): value is StudyPlanModuleSummary {
  if (!value || typeof value !== 'object') return false;
  const summary = value as Partial<Record<keyof StudyPlanModuleSummary, unknown>>;

  return (
    typeof summary.code === 'string' &&
    VALID_MODULE_CODES.has(summary.code) &&
    typeof summary.name === 'string' &&
    typeof summary.questionsCompleted === 'number' &&
    typeof summary.questionsTotal === 'number'
  );
}

/**
 * @description Type guard for one `topics` entry. A malformed entry is dropped rather than
 * partially rendered, same reasoning as `isValidRecentSession` in `practice-api.ts`.
 * @param value - One element of the raw `topics` array.
 */
function isValidTopic(value: unknown): value is StudyPlanTopic {
  if (!value || typeof value !== 'object') return false;
  const topic = value as Partial<Record<keyof StudyPlanTopic, unknown>>;

  return (
    typeof topic.id === 'string' &&
    typeof topic.name === 'string' &&
    typeof topic.moduleCode === 'string' &&
    VALID_MODULE_CODES.has(topic.moduleCode) &&
    typeof topic.status === 'string' &&
    VALID_TOPIC_STATUSES.has(topic.status) &&
    (topic.competencyPercent === null || typeof topic.competencyPercent === 'number')
  );
}

/**
 * @description Type guard for one `todayQueue` entry. A malformed entry is dropped rather than
 * partially rendered, same reasoning as `isValidRecentSession` in `practice-api.ts`.
 * @param value - One element of the raw `todayQueue` array.
 */
function isValidLesson(value: unknown): value is StudyPlanLesson {
  if (!value || typeof value !== 'object') return false;
  const lesson = value as Partial<Record<keyof StudyPlanLesson, unknown>>;

  return (
    typeof lesson.id === 'string' &&
    typeof lesson.domainCode === 'string' &&
    VALID_MODULE_CODES.has(lesson.domainCode) &&
    typeof lesson.category === 'string' &&
    typeof lesson.title === 'string' &&
    typeof lesson.whyText === 'string' &&
    typeof lesson.completed === 'boolean' &&
    (lesson.topicId === null || typeof lesson.topicId === 'string')
  );
}

/**
 * @description Type guard for one `weeklyFocus` entry. A malformed entry is dropped rather than
 * partially rendered, same reasoning as `isValidRecentSession` in `practice-api.ts`.
 * @param value - One element of the raw `weeklyFocus` array.
 */
function isValidWeeklyFocusSegment(value: unknown): value is StudyPlanWeeklyFocusSegment {
  if (!value || typeof value !== 'object') return false;
  const segment = value as Partial<Record<keyof StudyPlanWeeklyFocusSegment, unknown>>;

  return (
    typeof segment.code === 'string' &&
    VALID_MODULE_CODES.has(segment.code) &&
    typeof segment.label === 'string' &&
    typeof segment.minutes === 'number'
  );
}

const EMPTY_PRIORITY: StudyPlanPriority = {
  topicId: null,
  topicName: null,
  moduleLabel: null,
  domainCode: null,
  competencyPercent: null,
  reasonText: null,
  recommendedTopicCount: 0,
  estimatedMinutes: 0,
};

/** Same default the backend seeds a new row with (`User.studyDays`/`User.sessionLengthMinutes`
 *  in `packages/db/schema.prisma`) — Mon-Sat on, Sun off, 25-minute sessions. */
const DEFAULT_STUDY_PLAN_PREFERENCES: StudyPlanPreferences = {
  studyDays: [true, true, true, true, true, true, false],
  sessionLengthMinutes: 25,
  targetExamDate: null,
};

function isValidStudyPlanPreferences(value: unknown): value is StudyPlanPreferences {
  if (!value || typeof value !== 'object') return false;
  const prefs = value as Partial<Record<keyof StudyPlanPreferences, unknown>>;

  return (
    Array.isArray(prefs.studyDays) &&
    prefs.studyDays.length === 7 &&
    prefs.studyDays.every((day) => typeof day === 'boolean') &&
    typeof prefs.sessionLengthMinutes === 'number' &&
    (prefs.targetExamDate === null || typeof prefs.targetExamDate === 'string')
  );
}

/**
 * The all-empty/zero overview this page renders before the backend has any real data, and the
 * shape backend devs should return from `STUDY_PLAN_OVERVIEW_ENDPOINT` once it exists. It must
 * not invent syllabus or progress records while the endpoint is unavailable.
 */
export const EMPTY_STUDY_PLAN_OVERVIEW: StudyPlanOverview = {
  priority: EMPTY_PRIORITY,
  moduleSummaries: [],
  topics: [],
  totalQuestions: 0,
  totalPoints: 0,
  todayQueue: [],
  weekdayLessonCount: 0,
  weeklyFocus: [],
  studyPlanPreferences: DEFAULT_STUDY_PLAN_PREFERENCES,
};

/**
 * @description Narrows an unknown JSON value to a typed `StudyPlanOverview`, defaulting any
 * missing/malformed field to its empty equivalent. Missing collections remain empty until the
 * backend owns the study-plan data.
 * @param raw - The parsed JSON body of the study plan overview response.
 */
function mapStudyPlanOverviewResponse(raw: unknown): StudyPlanOverview {
  const body = (raw ?? {}) as Partial<StudyPlanOverview>;
  const priority: Partial<StudyPlanPriority> = body.priority ?? {};

  return {
    priority: {
      topicId: stringOrNull(priority.topicId),
      topicName: stringOrNull(priority.topicName),
      moduleLabel: stringOrNull(priority.moduleLabel),
      domainCode: VALID_MODULE_CODES.has(priority.domainCode as string)
        ? (priority.domainCode as StudyPlanPriority['domainCode'])
        : null,
      competencyPercent: numberOrNull(priority.competencyPercent),
      reasonText: stringOrNull(priority.reasonText),
      recommendedTopicCount: numberOrDefault(
        priority.recommendedTopicCount,
        EMPTY_PRIORITY.recommendedTopicCount,
      ),
      estimatedMinutes: numberOrDefault(priority.estimatedMinutes, EMPTY_PRIORITY.estimatedMinutes),
    },
    moduleSummaries: Array.isArray(body.moduleSummaries)
      ? body.moduleSummaries.filter(isValidModuleSummary)
      : [],
    topics: Array.isArray(body.topics) ? body.topics.filter(isValidTopic) : [],
    totalQuestions: numberOrDefault(body.totalQuestions, 0),
    totalPoints: numberOrDefault(body.totalPoints, 0),
    todayQueue: Array.isArray(body.todayQueue) ? body.todayQueue.filter(isValidLesson) : [],
    weekdayLessonCount: numberOrDefault(body.weekdayLessonCount, 0),
    weeklyFocus: Array.isArray(body.weeklyFocus)
      ? body.weeklyFocus.filter(isValidWeeklyFocusSegment)
      : [],
    studyPlanPreferences: isValidStudyPlanPreferences(body.studyPlanPreferences)
      ? body.studyPlanPreferences
      : DEFAULT_STUDY_PLAN_PREFERENCES,
  };
}

/**
 * @description Fetches the Study Plan overview (priority recommendation, per-module syllabus
 * summaries, and the full topic list) from the backend. Never throws on a missing/malformed
 * payload — callers get a fully-shaped `StudyPlanOverview` with empty collections. Still throws
 * on a network failure or non-OK response. Sends the access token: the route is behind
 * `JwtAuthGuard`, and a 401 from `authorizedFetch` signs the student out.
 * @param signal - Optional `AbortSignal` to cancel the request, e.g. on component unmount.
 */
export async function fetchStudyPlanOverview(signal?: AbortSignal): Promise<StudyPlanOverview> {
  const response = await authorizedFetch(`${API_BASE_URL}${STUDY_PLAN_OVERVIEW_ENDPOINT}`, {
    credentials: 'include',
    headers: { ...authHeader() },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch study plan overview: ${response.status}`);
  }

  const raw: unknown = await response.json();
  return mapStudyPlanOverviewResponse(raw);
}

export interface UpdateStudyPlanDetails {
  studyDays?: boolean[];
  sessionLengthMinutes?: number;
  targetExamDate?: string | null;
}

/**
 * @description Saves the "My plan" card's edit (`PATCH /student/profile/study-plan`). Every field
 * is independently optional — omit a field to leave it untouched server-side; `targetExamDate:
 * null` explicitly clears it. Throws on a validation error (400, e.g. no study day selected) or a
 * network failure — the caller should surface that rather than silently discarding the edit.
 */
export async function updateStudyPlan(details: UpdateStudyPlanDetails): Promise<void> {
  const response = await authorizedFetch(`${API_BASE_URL}${STUDY_PLAN_UPDATE_ENDPOINT}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify(details),
  });

  if (!response.ok) {
    throw new Error(`Failed to save study plan: ${response.status}`);
  }
}
