import type {
  AuthSession,
  SchoolSuggestion,
  StudentProfileExamGoal,
  StudentProfileIdentity,
  StudentProfileOverview,
  StudentProfileStats,
} from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import { changePassword, setPassword } from '@topsprep/ui/password-change';
import { STUDENT_PROFILE_OVERVIEW_ENDPOINT } from '../app/constants/profile.constant';
import { AuthApiError } from './auth-api';
import { API_BASE_URL } from './env';
import { numberOrDefault, numberOrNull, stringOrNull } from './parse-utils';

/**
 * The all-empty/null overview this page renders before the backend has any real data, and the
 * shape backend devs should return from `STUDENT_PROFILE_OVERVIEW_ENDPOINT` once it exists.
 * `program` stays `null` — no backend field exists for it yet.
 */
export const EMPTY_STUDENT_PROFILE_OVERVIEW: StudentProfileOverview = {
  // `true` until the server says otherwise, so a password account never flashes "Set a password".
  hasPassword: true,
  identity: { firstName: null, lastName: null, email: null },
  program: null,
  university: null,
  region: null,
  stats: { studyStreakDays: 0, sessionCount: 0, memberSinceLabel: null },
  examGoal: { targetExamDate: null, goalCompetencyLevel: null },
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
    hasPassword: body.hasPassword !== false,
    identity: {
      firstName: stringOrNull(identity.firstName),
      lastName: stringOrNull(identity.lastName),
      email: stringOrNull(identity.email),
    },
    program: stringOrNull(body.program),
    university: stringOrNull(body.university),
    region: stringOrNull(body.region),
    stats: {
      studyStreakDays: numberOrDefault(stats.studyStreakDays, emptyStats.studyStreakDays),
      sessionCount: numberOrDefault(stats.sessionCount, emptyStats.sessionCount),
      memberSinceLabel: stringOrNull(stats.memberSinceLabel),
    },
    examGoal: {
      targetExamDate: stringOrNull(examGoal.targetExamDate),
      goalCompetencyLevel: numberOrNull(examGoal.goalCompetencyLevel),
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
  /** A pick from `suggestSchools`. Mutually exclusive with `schoolName`; `null` clears it. */
  schoolId?: string | null;
  /** Manual/fallback entry when nothing suggested matched. Mutually exclusive with `schoolId`;
   *  blank or `null` clears it. */
  schoolName?: string | null;
  /** A `PH_REGIONS` code; `null` clears it. */
  region?: string | null;
}

/** What `PATCH /auth/profile` hands back that the student pages use. */
export interface UpdatedStudentProfile extends StudentProfileIdentity {
  schoolId: string | null;
  region: string | null;
}

/**
 * @description Onboarding step 3 and Account › Profile's school typeahead
 * (`GET /student/schools/suggest`). Returns a starter list of approved schools on a blank query,
 * and `[]` on a network/parse failure — the suggest input degrades to plain free-text entry
 * rather than surfacing an error.
 */
export async function suggestSchools(query: string): Promise<SchoolSuggestion[]> {
  try {
    const response = await authorizedFetch(
      `${API_BASE_URL}/student/schools/suggest?q=${encodeURIComponent(query)}`,
      { credentials: 'include', headers: { ...authHeader() } },
    );
    if (!response.ok) return [];
    const raw: unknown = await response.json();
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (entry): entry is SchoolSuggestion =>
        typeof entry === 'object' &&
        entry !== null &&
        typeof (entry as SchoolSuggestion).id === 'string' &&
        typeof (entry as SchoolSuggestion).name === 'string',
    );
  } catch {
    return [];
  }
}

/**
 * @description Calls `PATCH /auth/profile` (docs/TO-RESOLVE.md #14). Every field is independently
 * optional — omit a field to leave it untouched server-side. Throws `AuthApiError` on a duplicate
 * email (409) or a malformed field (400), or `Error` on a network failure.
 */
export async function updateStudentProfile(
  details: UpdateProfileDetails,
): Promise<UpdatedStudentProfile> {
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
    schoolId?: string | null;
    region?: string | null;
  };
  return {
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    schoolId: user.schoolId ?? null,
    region: user.region ?? null,
  };
}

export interface ChangePasswordDetails {
  currentPassword: string;
  newPassword: string;
}

/**
 * @description Changes the student's password — a thin wrapper over the shared `changePassword`
 * (`@topsprep/ui/password-change`), which also stores the re-issued access token and signs out
 * only on a genuinely expired session. Throws `PasswordChangeError`, whose `message` is the
 * on-form copy (incorrect current password, Google-only account, weak new password, too many
 * attempts, expired session).
 */
export async function changeStudentPassword(details: ChangePasswordDetails): Promise<AuthSession> {
  return changePassword(API_BASE_URL, details);
}

/**
 * @description Adds a first password to a Google-only account (`POST /auth/set-password`) so the
 * student can also sign in with email + password. Throws `PasswordChangeError` like
 * `changeStudentPassword`.
 */
export async function setStudentPassword(newPassword: string): Promise<AuthSession> {
  return setPassword(API_BASE_URL, { newPassword });
}
