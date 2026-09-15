import type {
  StudyPlanModuleSummary,
  StudyPlanOverview,
  StudyPlanPriority,
  StudyPlanTopic,
} from '@topsprep/types';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import {
  DEFAULT_SYLLABUS_TOPICS,
  STUDY_PLAN_OVERVIEW_ENDPOINT,
  SYLLABUS_MODULES,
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

const EMPTY_PRIORITY: StudyPlanPriority = {
  topicName: null,
  moduleLabel: null,
  competencyPercent: null,
  reasonText: null,
  recommendedTopicCount: 0,
  estimatedMinutes: 0,
};

/**
 * Every static syllabus topic (see `DEFAULT_SYLLABUS_TOPICS`), forced to the empty
 * `'not-started'`/`null` state — never a mix of mock statuses — until the diagnostic assessment
 * has real per-topic results.
 */
const EMPTY_TOPICS: StudyPlanTopic[] = DEFAULT_SYLLABUS_TOPICS.map((topic) => ({
  ...topic,
  status: 'not-started',
  competencyPercent: null,
}));

/**
 * The all-empty/zero overview this page renders before the backend has any real data, and the
 * shape backend devs should return from `STUDY_PLAN_OVERVIEW_ENDPOINT` once it exists. Module
 * names/codes and topic names are static syllabus reference data (see `study-plan.constant.ts`)
 * included here as a convenience default — everything per-student (`priority`, topic
 * `status`/`competencyPercent`, `questionsCompleted`) is zeroed/nulled out.
 */
export const EMPTY_STUDY_PLAN_OVERVIEW: StudyPlanOverview = {
  priority: EMPTY_PRIORITY,
  moduleSummaries: SYLLABUS_MODULES.map((module) => ({
    ...module,
    questionsCompleted: 0,
    questionsTotal: 0,
  })),
  topics: EMPTY_TOPICS,
  totalQuestions: 0,
  totalPoints: 0,
};

/**
 * @description Narrows an unknown JSON value to a typed `StudyPlanOverview`, defaulting any
 * missing/malformed field to its empty equivalent. Falls back to the static syllabus reference
 * topics/modules (rather than an empty array) when the backend doesn't return its own `topics`/
 * `moduleSummaries`, so the page still has something meaningful to render.
 * @param raw - The parsed JSON body of the study plan overview response.
 */
function mapStudyPlanOverviewResponse(raw: unknown): StudyPlanOverview {
  const body = (raw ?? {}) as Partial<StudyPlanOverview>;
  const priority: Partial<StudyPlanPriority> = body.priority ?? {};

  return {
    priority: {
      topicName: stringOrNull(priority.topicName),
      moduleLabel: stringOrNull(priority.moduleLabel),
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
      : EMPTY_STUDY_PLAN_OVERVIEW.moduleSummaries,
    topics: Array.isArray(body.topics) ? body.topics.filter(isValidTopic) : EMPTY_TOPICS,
    totalQuestions: numberOrDefault(body.totalQuestions, 0),
    totalPoints: numberOrDefault(body.totalPoints, 0),
  };
}

/**
 * @description Fetches the Study Plan overview (priority recommendation, per-module syllabus
 * summaries, and the full topic list) from the backend. Never throws on a missing/malformed
 * payload — callers get a fully-shaped `StudyPlanOverview`, falling back to the static syllabus
 * reference data for `topics`/`moduleSummaries`. Still throws on a network failure or non-OK
 * response (including the expected 404 until `student/study-plan/overview` is implemented).
 * @param signal - Optional `AbortSignal` to cancel the request, e.g. on component unmount.
 */
export async function fetchStudyPlanOverview(signal?: AbortSignal): Promise<StudyPlanOverview> {
  const response = await authorizedFetch(`${API_BASE_URL}${STUDY_PLAN_OVERVIEW_ENDPOINT}`, {
    credentials: 'include',
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch study plan overview: ${response.status}`);
  }

  const raw: unknown = await response.json();
  return mapStudyPlanOverviewResponse(raw);
}
