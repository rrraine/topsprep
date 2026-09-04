import type { PracticeAreaOverview } from '@topsprep/types';
import { PRACTICE_AREA_OVERVIEW_ENDPOINT } from '../app/constants/practice.constant';
import { API_BASE_URL } from './env';

/**
 * The all-empty overview this page renders before the backend has any session history, and the
 * shape backend devs should return from `PRACTICE_AREA_OVERVIEW_ENDPOINT` once it exists.
 * `isZenModeRecommended` defaults to `false` — there is no adaptive-engine recommendation logic
 * until TOPS-AI (Sprint 3), so the "Recommended" ribbon should stay hidden until the backend can
 * actually justify it.
 */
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
    recentSessions: Array.isArray(body.recentSessions) ? body.recentSessions : [],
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
  const response = await fetch(`${API_BASE_URL}${PRACTICE_AREA_OVERVIEW_ENDPOINT}`, {
    credentials: 'include',
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch practice area overview: ${response.status}`);
  }

  const raw: unknown = await response.json();
  return mapPracticeAreaOverviewResponse(raw);
}
