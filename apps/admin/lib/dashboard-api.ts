import type {
  AdminDashboardSummary,
  DashboardActivityItem,
  DashboardChartPoint,
  DashboardTopicDistribution,
  StudentMasteryOverview,
} from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import { ADMIN_DASHBOARD_OVERVIEW_ENDPOINT } from '../app/constants/dashboard.constant';
import { API_BASE_URL } from './env';

/**
 * The Admin dashboard overview as the page uses it. `summary` and `studentMastery` are `null` when
 * the response didn't include a usable value, so their cards show "couldn't load" instead of a
 * misleading zero. Arrays fall back to empty, and each section shows its own empty state.
 */
export interface AdminDashboardView {
  summary: AdminDashboardSummary | null;
  userGrowth: DashboardChartPoint[];
  weeklySessions: DashboardChartPoint[];
  contentDistribution: DashboardTopicDistribution[];
  recentActivity: DashboardActivityItem[];
  studentMastery: StudentMasteryOverview | null;
}

/** Every section empty and both objects missing: what the page shows when the fetch fails. */
export const EMPTY_DASHBOARD_VIEW: AdminDashboardView = {
  summary: null,
  userGrowth: [],
  weeklySessions: [],
  contentDistribution: [],
  recentActivity: [],
  studentMastery: null,
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

/**
 * @description Accepts the summary only when every figure the three cards read is a real count.
 * A partial object would render as a mix of numbers and blanks, so it's treated as missing.
 * @param raw - The `summary` field of the response.
 */
function toSummary(raw: unknown): AdminDashboardSummary | null {
  if (!isRecord(raw)) return null;
  const { students, questionBank, review, avgSessionsPerStudent } = raw;
  if (!isRecord(students) || !isRecord(questionBank) || !isRecord(review)) return null;
  const counts = [
    students.total,
    students.activeThisWeek,
    students.withRoadmap,
    questionBank.published,
    questionBank.mockExamPool,
    questionBank.mockExamsThisWeek,
    review.pending,
    avgSessionsPerStudent,
  ];
  return counts.every(isCount) ? (raw as unknown as AdminDashboardSummary) : null;
}

/**
 * @description Accepts the strengths-and-weaknesses block when its top-level shape is right. Rows
 * with a missing `bands` already render as "not enough data", so they don't need deeper checks.
 * @param raw - The `studentMastery` field of the response.
 */
function toStudentMastery(raw: unknown): StudentMasteryOverview | null {
  if (!isRecord(raw)) return null;
  if (!isCount(raw.totalStudents) || !Array.isArray(raw.modules) || !Array.isArray(raw.topics)) {
    return null;
  }
  return raw as unknown as StudentMasteryOverview;
}

/**
 * @description Narrows the parsed JSON body to an `AdminDashboardView`. Arrays default to empty;
 * `summary` and `studentMastery` default to `null`. Keeps shape checks out of the components.
 * @param raw - The parsed JSON body of the dashboard overview response.
 */
function mapDashboardOverviewResponse(raw: unknown): AdminDashboardView {
  const body = isRecord(raw) ? raw : {};
  const arrayOr = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);
  return {
    summary: toSummary(body.summary),
    userGrowth: arrayOr<DashboardChartPoint>(body.userGrowth),
    weeklySessions: arrayOr<DashboardChartPoint>(body.weeklySessions),
    contentDistribution: arrayOr<DashboardTopicDistribution>(body.contentDistribution),
    recentActivity: arrayOr<DashboardActivityItem>(body.recentActivity),
    studentMastery: toStudentMastery(body.studentMastery),
  };
}

/**
 * @description Fetches the Admin dashboard overview: summary cards, User Growth / Weekly Sessions
 * charts, student strengths and weaknesses, Content Distribution, and Recent Activity. Never
 * throws on a missing or malformed payload (see `mapDashboardOverviewResponse`), but still throws
 * on a network failure or non-OK response, since "couldn't reach the server" and "no data yet" are
 * different states.
 * @param signal - Optional `AbortSignal` to cancel the request, e.g. on unmount.
 */
export async function fetchAdminDashboardOverview(
  signal?: AbortSignal,
): Promise<AdminDashboardView> {
  const response = await authorizedFetch(`${API_BASE_URL}${ADMIN_DASHBOARD_OVERVIEW_ENDPOINT}`, {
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
