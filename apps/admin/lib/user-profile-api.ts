import type {
  DashboardChartPoint,
  UserProfileDetail,
  UserProfileDomainScore,
  UserProfileRecentSession,
  UserProfileRoadmapDomain,
  UserProfileScoreHistoryEntry,
  UserProfileStats,
  UserProfileStudyInfo,
  UserProfileWeeklyActivity,
} from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import { userProfileDetailEndpoint } from '../app/constants/user-management.constant';
import { API_BASE_URL } from './env';

/** Empty-state shape for `UserProfileDetail.stats` — shared with the page's own fallback rendering. */
export const EMPTY_USER_PROFILE_STATS: UserProfileStats = {
  preTestScore: 0,
  currentScore: 0,
  scoreGain: 0,
  sessions: 0,
  mockExams: 0,
  roadmapPercent: 0,
  activeWeeks: 0,
  totalWeeks: 0,
};

/** Empty-state shape for `UserProfileDetail.studyInfo` — shared with the page's own fallback rendering. */
export const EMPTY_USER_PROFILE_STUDY_INFO: UserProfileStudyInfo = {
  assessmentStatus: 'Not yet assessed',
  overallReadinessLabel: '—',
  scoreGainLabel: '—',
  activeWeeksLabel: '—',
  studyStreakLabel: '—',
  totalSessionsLabel: '—',
};

/**
 * @description Narrows an unknown JSON value to a typed `UserProfileDetail`, defaulting
 * missing/malformed array fields to empty and a missing/malformed `stats`/`studyInfo` to their
 * empty shapes — same convention as `mapDashboardOverviewResponse` /
 * `mapContentBankListResponse` / `mapUserManagementListResponse`. `header` has no sensible empty
 * default (it drives page identity, not a widget), so a response without a plausible header
 * object is treated as unusable and throws; the page already falls back to the cached
 * `user-profile-preview.ts` row whenever this fetch fails.
 * @param raw - The parsed JSON body of the user profile detail response.
 */
function mapUserProfileDetailResponse(raw: unknown): UserProfileDetail {
  const body = (raw ?? {}) as Partial<UserProfileDetail>;

  if (typeof body.header !== 'object' || body.header === null) {
    throw new Error('User profile response is missing a header');
  }

  const stats = (body.stats ?? {}) as Partial<UserProfileStats>;
  const studyInfo = (body.studyInfo ?? {}) as Partial<UserProfileStudyInfo>;

  return {
    header: body.header,
    stats: {
      preTestScore: typeof stats.preTestScore === 'number' ? stats.preTestScore : 0,
      currentScore: typeof stats.currentScore === 'number' ? stats.currentScore : 0,
      scoreGain: typeof stats.scoreGain === 'number' ? stats.scoreGain : 0,
      sessions: typeof stats.sessions === 'number' ? stats.sessions : 0,
      mockExams: typeof stats.mockExams === 'number' ? stats.mockExams : 0,
      roadmapPercent: typeof stats.roadmapPercent === 'number' ? stats.roadmapPercent : 0,
      activeWeeks: typeof stats.activeWeeks === 'number' ? stats.activeWeeks : 0,
      totalWeeks: typeof stats.totalWeeks === 'number' ? stats.totalWeeks : 0,
    },
    domainScores: Array.isArray(body.domainScores)
      ? (body.domainScores as UserProfileDomainScore[])
      : [],
    strengths: Array.isArray(body.strengths) ? (body.strengths as string[]) : [],
    focusAreas: Array.isArray(body.focusAreas) ? (body.focusAreas as string[]) : [],
    scoreTrajectory: Array.isArray(body.scoreTrajectory)
      ? (body.scoreTrajectory as DashboardChartPoint[])
      : [],
    scoreHistory: Array.isArray(body.scoreHistory)
      ? (body.scoreHistory as UserProfileScoreHistoryEntry[])
      : [],
    roadmapProgress: Array.isArray(body.roadmapProgress)
      ? (body.roadmapProgress as UserProfileRoadmapDomain[])
      : [],
    studyInfo: {
      assessmentStatus:
        typeof studyInfo.assessmentStatus === 'string'
          ? studyInfo.assessmentStatus
          : EMPTY_USER_PROFILE_STUDY_INFO.assessmentStatus,
      overallReadinessLabel:
        typeof studyInfo.overallReadinessLabel === 'string'
          ? studyInfo.overallReadinessLabel
          : EMPTY_USER_PROFILE_STUDY_INFO.overallReadinessLabel,
      scoreGainLabel:
        typeof studyInfo.scoreGainLabel === 'string'
          ? studyInfo.scoreGainLabel
          : EMPTY_USER_PROFILE_STUDY_INFO.scoreGainLabel,
      activeWeeksLabel:
        typeof studyInfo.activeWeeksLabel === 'string'
          ? studyInfo.activeWeeksLabel
          : EMPTY_USER_PROFILE_STUDY_INFO.activeWeeksLabel,
      studyStreakLabel:
        typeof studyInfo.studyStreakLabel === 'string'
          ? studyInfo.studyStreakLabel
          : EMPTY_USER_PROFILE_STUDY_INFO.studyStreakLabel,
      totalSessionsLabel:
        typeof studyInfo.totalSessionsLabel === 'string'
          ? studyInfo.totalSessionsLabel
          : EMPTY_USER_PROFILE_STUDY_INFO.totalSessionsLabel,
    },
    recentSessions: Array.isArray(body.recentSessions)
      ? (body.recentSessions as UserProfileRecentSession[])
      : [],
    weeklyActivity: Array.isArray(body.weeklyActivity)
      ? (body.weeklyActivity as UserProfileWeeklyActivity[])
      : [],
  };
}

/**
 * @description Fetches one student's Single User Profile detail from the backend, narrowed to
 * `UserProfileDetail` via `mapUserProfileDetailResponse` (empty arrays/stats/studyInfo on a
 * malformed field, a thrown error if `header` is absent). Still throws on a network failure,
 * non-OK response, or missing header, since those are distinct from "the backend has partial
 * data".
 * @param userId - The student's id, from the `/user-management/[userId]` route param.
 * @param signal - Optional `AbortSignal` to cancel the request, e.g. on component unmount.
 */
export async function fetchUserProfileDetail(
  userId: string,
  signal?: AbortSignal,
): Promise<UserProfileDetail> {
  const response = await authorizedFetch(`${API_BASE_URL}${userProfileDetailEndpoint(userId)}`, {
    credentials: 'include',
    headers: { ...authHeader() },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch user profile ${userId}: ${response.status}`);
  }

  const raw: unknown = await response.json();
  return mapUserProfileDetailResponse(raw);
}
