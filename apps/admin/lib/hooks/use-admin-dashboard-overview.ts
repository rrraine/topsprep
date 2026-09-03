'use client';

import type { AdminDashboardOverview } from '@topsprep/types';
import { useEffect, useState } from 'react';
import { fetchAdminDashboardOverview } from '../dashboard-api';

export interface UseAdminDashboardOverviewResult {
  data: AdminDashboardOverview | null;
  isLoading: boolean;
  error: Error | null;
}

const EMPTY_OVERVIEW: AdminDashboardOverview = {
  kpis: [],
  userGrowth: [],
  weeklySessions: [],
  contentDistribution: [],
  recentActivity: [],
  quickStats: [],
};

/**
 * @description Loads the Admin dashboard overview once on mount. Exposes `isLoading` for a
 * per-section skeleton and `error` for a network/server failure — in the error case `data` still
 * resolves to an empty overview so every section can fall back to its own "no data yet" state
 * instead of the whole page breaking.
 */
export function useAdminDashboardOverview(): UseAdminDashboardOverviewResult {
  const [data, setData] = useState<AdminDashboardOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchAdminDashboardOverview(controller.signal)
      .then((overview) => {
        setData(overview);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof Error ? caught : new Error('Failed to load dashboard'));
        setData(EMPTY_OVERVIEW);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, []);

  return { data, isLoading, error };
}
