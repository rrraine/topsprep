import type {
  AiGradingBudgetStatus,
  PracticeAreaOverview,
  PracticeRecentSession,
} from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import {
  AI_GRADING_BUDGET_ENDPOINT,
  PRACTICE_AREA_OVERVIEW_ENDPOINT,
} from '../app/constants/practice.constant';
import { API_BASE_URL } from './env';

export const VALID_SESSION_MODES: ReadonlySet<string> = new Set([
  'Zen Mode',
  'Study Area',
  'Practice',
  'Mock Exam',
  'Practical Playground',
  'TOPCIT Simulation Exam',
]);

/**
 * @description Type guard for one `recentSessions` entry. There's no sensible empty/zero
 * fallback for an individual field here (e.g. defaulting a missing `accuracyPercent` to `0`
 * would misreport a real session), so a malformed entry is dropped from the list entirely
 * rather than partially rendered.
 * @param value - One element of the raw `recentSessions` array.
 */
export function isValidRecentSession(value: unknown): value is PracticeRecentSession {
  if (!value || typeof value !== 'object') return false;
  const session = value as Partial<Record<keyof PracticeRecentSession, unknown>>;

  return (
    typeof session.id === 'string' &&
    typeof session.label === 'string' &&
    typeof session.mode === 'string' &&
    VALID_SESSION_MODES.has(session.mode) &&
    typeof session.scoreLabel === 'string' &&
    typeof session.dateLabel === 'string' &&
    typeof session.timeLabel === 'string' &&
    typeof session.questionCount === 'number' &&
    (session.accuracyPercent === null || typeof session.accuracyPercent === 'number') &&
    (session.href === null || typeof session.href === 'string')
  );
}

/** The all-empty overview the page renders while loading or if the request fails — no
 *  fabricated history, and no "Recommended" ribbon without the backend's say-so. */
export const EMPTY_PRACTICE_AREA_OVERVIEW: PracticeAreaOverview = {
  recentSessions: [],
  isZenModeRecommended: false,
};

/**
 * @description Narrows an unknown JSON value to a typed `PracticeAreaOverview`, defaulting any
 * missing/malformed field to its empty equivalent.
 * @param raw - The parsed JSON body of the practice area overview response.
 */
function mapPracticeAreaOverviewResponse(raw: unknown): PracticeAreaOverview {
  const body = (raw ?? {}) as Partial<PracticeAreaOverview>;

  return {
    recentSessions: Array.isArray(body.recentSessions)
      ? body.recentSessions.filter(isValidRecentSession)
      : [],
    isZenModeRecommended: body.isZenModeRecommended === true,
  };
}

/**
 * @description Fetches the Practice Area overview (recent session history and whether the
 * adaptive engine currently recommends Zen Mode) from the backend. Never throws on a
 * missing/malformed payload — callers get a fully-shaped, empty `PracticeAreaOverview` instead.
 * Still throws on a network failure or non-OK response (including the expected 404 until
 * `student/practice/overview` is implemented).
 * @param signal - Optional `AbortSignal` to cancel the request, e.g. on component unmount.
 */
export async function fetchPracticeAreaOverview(
  signal?: AbortSignal,
): Promise<PracticeAreaOverview> {
  const response = await authorizedFetch(`${API_BASE_URL}${PRACTICE_AREA_OVERVIEW_ENDPOINT}`, {
    credentials: 'include',
    headers: { ...authHeader() },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch practice area overview: ${response.status}`);
  }

  const raw: unknown = await response.json();
  return mapPracticeAreaOverviewResponse(raw);
}

/**
 * @description Fetches the AI Grading Usage bar's data — a read-only peek at the Zen/Targeted
 * AI-grading budget, never a call that itself spends a use.
 * @param signal - Optional `AbortSignal` to cancel the request, e.g. on component unmount.
 */
export async function fetchAiGradingBudget(signal?: AbortSignal): Promise<AiGradingBudgetStatus> {
  const response = await authorizedFetch(`${API_BASE_URL}${AI_GRADING_BUDGET_ENDPOINT}`, {
    credentials: 'include',
    headers: { ...authHeader() },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch AI grading budget: ${response.status}`);
  }

  return (await response.json()) as AiGradingBudgetStatus;
}
