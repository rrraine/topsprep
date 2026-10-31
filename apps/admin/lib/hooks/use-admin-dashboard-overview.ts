'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  EMPTY_DASHBOARD_VIEW,
  fetchAdminDashboardOverview,
  type AdminDashboardView,
} from '../dashboard-api';

export interface UseAdminDashboardOverviewResult {
  data: AdminDashboardView | null;
  isLoading: boolean;
  error: Error | null;
  /** Fetches the overview again, e.g. from a section's "Try again" button. */
  retry: () => void;
}

/**
 * @description Loads the Admin dashboard overview on mount and again on `retry()`. Exposes
 * `isLoading` for per-section skeletons and `error` for a network or server failure. On error,
 * `data` becomes `EMPTY_DASHBOARD_VIEW` so every section can show its own fallback instead of the
 * whole page breaking.
 */
export function useAdminDashboardOverview(): UseAdminDashboardOverviewResult {
  const [data, setData] = useState<AdminDashboardView | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [attempt, setAttempt] = useState(0);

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
        setData(EMPTY_DASHBOARD_VIEW);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback((): void => {
    setIsLoading(true);
    setError(null);
    setAttempt((current) => current + 1);
  }, []);

  return { data, isLoading, error, retry };
}
