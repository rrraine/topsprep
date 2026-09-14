import type {
  StudentProfileIdentity,
  StudentProfileOverview,
  StudentProfileStats,
} from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import { STUDENT_PROFILE_OVERVIEW_ENDPOINT } from '../app/constants/profile.constant';
import { API_BASE_URL } from './env';
import { numberOrDefault, stringOrNull } from './parse-utils';

/**
 * The all-empty/null overview this page renders before the backend has any real data, and the
 * shape backend devs should return from `STUDENT_PROFILE_OVERVIEW_ENDPOINT` once it exists.
 * `identity`/`program`/`university` are all `null` — see the interface's own doc comment on why
 * even `firstName`/`lastName` have no real source today, not just no data yet.
 */
export const EMPTY_STUDENT_PROFILE_OVERVIEW: StudentProfileOverview = {
  identity: { firstName: null, lastName: null, email: null },
  program: null,
  university: null,
  stats: { studyStreakDays: 0, sessionCount: 0, memberSinceLabel: null },
};

/**
 * @description Narrows an unknown JSON value to a typed `StudentProfileOverview`, defaulting
 * any missing/malformed field to its empty equivalent.
 * @param raw - The parsed JSON body of the profile overview response.
 */
function mapProfileOverviewResponse(raw: unknown): StudentProfileOverview {
  const body = (raw ?? {}) as Partial<StudentProfileOverview>;
  const identity: Partial<StudentProfileIdentity> = body.identity ?? {};
  const stats: Partial<StudentProfileStats> = body.stats ?? {};
  const emptyStats = EMPTY_STUDENT_PROFILE_OVERVIEW.stats;

  return {
    identity: {
      firstName: stringOrNull(identity.firstName),
      lastName: stringOrNull(identity.lastName),
      email: stringOrNull(identity.email),
    },
    program: stringOrNull(body.program),
    university: stringOrNull(body.university),
    stats: {
      studyStreakDays: numberOrDefault(stats.studyStreakDays, emptyStats.studyStreakDays),
      sessionCount: numberOrDefault(stats.sessionCount, emptyStats.sessionCount),
      memberSinceLabel: stringOrNull(stats.memberSinceLabel),
    },
  };
}

/**
 * @description Fetches the Student profile overview (identity, program/university, and header
 * stats) from the backend. Never throws on a missing/malformed payload — callers get a
 * fully-shaped, empty `StudentProfileOverview` instead. Still throws on a network failure or
 * non-OK response (including the expected 404 until `student/profile/overview` is implemented).
 * @param signal - Optional `AbortSignal` to cancel the request, e.g. on component unmount.
 */
export async function fetchStudentProfileOverview(
  signal?: AbortSignal,
): Promise<StudentProfileOverview> {
  const response = await authorizedFetch(`${API_BASE_URL}${STUDENT_PROFILE_OVERVIEW_ENDPOINT}`, {
    credentials: 'include',
    headers: { ...authHeader() },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch profile overview: ${response.status}`);
  }

  const raw: unknown = await response.json();
  return mapProfileOverviewResponse(raw);
}
