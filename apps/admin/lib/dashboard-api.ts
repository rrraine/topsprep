import type {
  AdminDashboardOverview,
  DashboardActivityItem,
  DashboardChartPoint,
  DashboardKpiCard,
  DashboardQuickStat,
  DashboardTopicDistribution,
} from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import {
  ADMIN_DASHBOARD_OVERVIEW_ENDPOINT,
  type AdminDashboardKpiDefinition,
  type AdminDashboardQuickStatDefinition,
} from '../app/constants/dashboard.constant';
import { API_BASE_URL } from './env';

const EMPTY_OVERVIEW: AdminDashboardOverview = {
  kpis: [],
  userGrowth: [],
  weeklySessions: [],
  contentDistribution: [],
  recentActivity: [],
  quickStats: [],
};

/**
 * @description Narrows an unknown JSON value to a typed `AdminDashboardOverview`, defaulting any
 * missing or malformed field to an empty array. Keeps the component tree free of shape checks —
 * every dashboard section can assume it always receives an array and renders its own empty state
 * when that array happens to be empty.
 * @param raw - The parsed JSON body of the dashboard overview response.
 */
function mapDashboardOverviewResponse(raw: unknown): AdminDashboardOverview {
  const body = (raw ?? {}) as Partial<AdminDashboardOverview>;
  return {
    kpis: Array.isArray(body.kpis) ? (body.kpis as DashboardKpiCard[]) : EMPTY_OVERVIEW.kpis,
    userGrowth: Array.isArray(body.userGrowth)
      ? (body.userGrowth as DashboardChartPoint[])
      : EMPTY_OVERVIEW.userGrowth,
    weeklySessions: Array.isArray(body.weeklySessions)
      ? (body.weeklySessions as DashboardChartPoint[])
      : EMPTY_OVERVIEW.weeklySessions,
    contentDistribution: Array.isArray(body.contentDistribution)
      ? (body.contentDistribution as DashboardTopicDistribution[])
      : EMPTY_OVERVIEW.contentDistribution,
    recentActivity: Array.isArray(body.recentActivity)
      ? (body.recentActivity as DashboardActivityItem[])
      : EMPTY_OVERVIEW.recentActivity,
    quickStats: Array.isArray(body.quickStats)
      ? (body.quickStats as DashboardQuickStat[])
      : EMPTY_OVERVIEW.quickStats,
  };
}

/**
 * @description Fetches the Admin dashboard overview (KPI cards, User Growth / Weekly Sessions
 * charts, Content Distribution, Recent Activity, and the bottom quick-stats row) from the backend.
 * Never throws on a missing/malformed payload — callers get an all-empty `AdminDashboardOverview`
 * instead, so the page can render its section-level empty states. It still throws on a network
 * failure or non-OK response, since those are distinct from "the backend has no data yet".
 * @param signal - Optional `AbortSignal` to cancel the request, e.g. on component unmount.
 */
export async function fetchAdminDashboardOverview(
  signal?: AbortSignal,
): Promise<AdminDashboardOverview> {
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

export interface AdminDashboardKpiViewModel extends DashboardKpiCard {
  /** True when the overview response had no entry for this card's `id`. */
  isEmpty: boolean;
}

/**
 * @description Fills in the four fixed KPI card slots (`ADMIN_DASHBOARD_KPI_DEFINITIONS`) from
 * the fetched overview's `kpis` array, matched by `id`. A definition with no matching entry
 * renders as `value: 0` with its own `emptyMessage` instead of the backend's `deltaLabel` — so
 * the top row always shows all four cards, each degrading independently rather than as one
 * combined empty state.
 * @param definitions - The fixed card shells (label/icon/tone/emptyMessage), in display order.
 * @param kpis - The live KPI cards from the overview response, if any.
 */
export function mergeAdminDashboardKpis(
  definitions: AdminDashboardKpiDefinition[],
  kpis: DashboardKpiCard[],
): AdminDashboardKpiViewModel[] {
  const kpiById = new Map(kpis.map((kpi) => [kpi.id, kpi]));

  return definitions.map((definition) => {
    const match = kpiById.get(definition.id);
    if (match) return { ...match, isEmpty: false };

    return {
      id: definition.id,
      label: definition.label,
      value: 0,
      deltaLabel: definition.emptyMessage,
      icon: definition.icon,
      tone: definition.tone,
      isEmpty: true,
    };
  });
}

export interface AdminDashboardQuickStatViewModel extends DashboardQuickStat {
  /** True when the overview response had no entry for this card's `id`. */
  isEmpty: boolean;
}

/**
 * @description Fills in the four fixed bottom-row quick-stat slots
 * (`ADMIN_DASHBOARD_QUICK_STAT_DEFINITIONS`) from the fetched overview's `quickStats` array,
 * matched by `id`. A definition with no matching entry renders as `value: '0'` with its own
 * `emptyMessage` instead of the backend's `sublabel`, and drops the action link — so the bottom
 * row always shows all four cards, each degrading independently rather than as one combined
 * empty state.
 * @param definitions - The fixed card shells (label/emptyMessage/actionLabel), in display order.
 * @param quickStats - The live quick-stat cards from the overview response, if any.
 */
export function mergeAdminDashboardQuickStats(
  definitions: AdminDashboardQuickStatDefinition[],
  quickStats: DashboardQuickStat[],
): AdminDashboardQuickStatViewModel[] {
  const statById = new Map(quickStats.map((stat) => [stat.id, stat]));

  return definitions.map((definition) => {
    const match = statById.get(definition.id);
    if (match) return { ...match, isEmpty: false };

    return {
      id: definition.id,
      label: definition.label,
      value: '0',
      sublabel: definition.emptyMessage,
      isEmpty: true,
    };
  });
}
