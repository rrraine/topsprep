'use client';

import type { StudentDashboardOverview } from '@topsprep/types';
import { useEffect, useRef, useState } from 'react';
import { EMPTY_STUDENT_DASHBOARD_OVERVIEW, fetchStudentDashboardOverview } from '../dashboard-api';

export interface UseStudentDashboardOverviewResult {
  data: StudentDashboardOverview;
  isLoading: boolean;
  error: Error | null;
}

const REFRESH_INTERVAL_MS = 60_000;

/**
 * @description Loads the Student dashboard overview on mount, then keeps it fresh: refetches every
 * `REFRESH_INTERVAL_MS` while the tab is visible, and immediately again the moment the tab regains
 * focus (so a backgrounded tab doesn't wait out the rest of its interval to catch up). No fetches
 * fire while the tab is hidden. `data` always resolves to a fully-shaped
 * `StudentDashboardOverview` — starting as (and, on error, falling back to)
 * `EMPTY_STUDENT_DASHBOARD_OVERVIEW` — so every widget can render immediately in its empty state
 * rather than the page needing a null-check per section. Exposes `isLoading` in case a caller
 * wants a skeleton, and `error` for a network/server failure (expected until
 * `student/dashboard/overview` is implemented on the backend).
 */
export function useStudentDashboardOverview(): UseStudentDashboardOverviewResult {
  const [data, setData] = useState<StudentDashboardOverview>(EMPTY_STUDENT_DASHBOARD_OVERVIEW);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    function load(): void {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;

      fetchStudentDashboardOverview(controller.signal)
        .then((overview) => {
          setData(overview);
          setError(null);
        })
        .catch((caught: unknown) => {
          if (controller.signal.aborted) return;
          setError(caught instanceof Error ? caught : new Error('Failed to load dashboard'));
          setData(EMPTY_STUDENT_DASHBOARD_OVERVIEW);
        })
        .finally(() => {
          if (!controller.signal.aborted) setIsLoading(false);
        });
    }

    function handleVisibilityChange(): void {
      if (document.visibilityState === 'visible') load();
    }

    load();
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, REFRESH_INTERVAL_MS);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      controllerRef.current?.abort();
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return { data, isLoading, error };
}
