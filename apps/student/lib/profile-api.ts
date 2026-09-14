import type {
  AuthSession,
  StudentProfileExamGoal,
  StudentProfileIdentity,
  StudentProfileOverview,
  StudentProfileStats,
} from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import { STUDENT_PROFILE_OVERVIEW_ENDPOINT } from '../app/constants/profile.constant';
import { AuthApiError } from './auth-api';
import { API_BASE_URL } from './env';
import { numberOrDefault, numberOrNull, stringOrNull } from './parse-utils';

/**
 * The all-empty/null overview this page renders before the backend has any real data, and the
 * shape backend devs should return from `STUDENT_PROFILE_OVERVIEW_ENDPOINT` once it exists.
 * `program`/`university` stay `null` — no backend field exists for either yet.
 */
export const EMPTY_STUDENT_PROFILE_OVERVIEW: StudentProfileOverview = {
  identity: { firstName: null, lastName: null, email: null },
  program: null,
  university: null,
  stats: { studyStreakDays: 0, sessionCount: 0, memberSinceLabel: null },
  examGoal: { targetExamDate: null, goalLevel: null },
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
  const examGoal: Partial<StudentProfileExamGoal> = body.examGoal ?? {};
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
    examGoal: {
      targetExamDate: stringOrNull(examGoal.targetExamDate),
      goalLevel: numberOrNull(examGoal.goalLevel),
    },
  };
}

/**
 * @description Fetches the Student profile overview (identity, program/university, header stats,
 * and the raw exam-date/goal-level pick) from the backend. Never throws on a missing/malformed
 * payload — callers get a fully-shaped, empty `StudentProfileOverview` instead. Still throws on a
 * network failure or non-OK response.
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

export interface UpdateProfileDetails {
  firstName?: string;
  lastName?: string;
  email?: string;
}

/**
 * @description Calls `PATCH /auth/profile` (docs/TO-RESOLVE.md #14). Every field is independently
 * optional — omit a field to leave it untouched server-side. Throws `AuthApiError` on a duplicate
 * email (409) or a malformed field (400), or `Error` on a network failure.
 */
export async function updateStudentProfile(
  details: UpdateProfileDetails,
): Promise<StudentProfileIdentity> {
  const response = await authorizedFetch(`${API_BASE_URL}/auth/profile`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify(details),
  });

  if (!response.ok) {
    throw new AuthApiError(response.status, `Failed to update profile: ${response.status}`);
  }

  const user = (await response.json()) as {
    firstName: string | null;
    lastName: string | null;
    email: string;
  };
  return { firstName: user.firstName, lastName: user.lastName, email: user.email };
}

export interface ChangePasswordDetails {
  currentPassword: string;
  newPassword: string;
}

/**
 * @description Calls `POST /auth/change-password`. On success the backend has already rotated
 * every session (docs/TO-RESOLVE.md #14's "token/session handling" requirement) — the caller MUST
 * store the returned `accessToken` (`setAccessToken`) immediately, since every token issued before
 * this call, including the one that authorized this very request, is now revoked. Throws
 * `AuthApiError` on an incorrect current password (401), a Google-only account with no password to
 * change (400), or a weak new password (400).
 *
 * Deliberately plain `fetch`, not `authorizedFetch` — same reasoning as `login`/`register`
 * (`auth-api.ts`): this route's 401 means "the current password you typed is wrong," a normal
 * validation failure, not an expired session. `authorizedFetch` treats every 401 as the latter and
 * force-clears the session, which would otherwise log the student out just for a typo.
 */
export async function changeStudentPassword(details: ChangePasswordDetails): Promise<AuthSession> {
  const response = await fetch(`${API_BASE_URL}/auth/change-password`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify(details),
  });

  if (!response.ok) {
    throw new AuthApiError(response.status, `Failed to change password: ${response.status}`);
  }

  return (await response.json()) as AuthSession;
}
