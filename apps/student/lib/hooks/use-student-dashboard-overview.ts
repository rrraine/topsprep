'use client';

import type { StudentDashboardOverview } from '@topsprep/types';
import { useEffect, useState } from 'react';
import { EMPTY_STUDENT_DASHBOARD_OVERVIEW, fetchStudentDashboardOverview } from '../dashboard-api';

export interface UseStudentDashboardOverviewResult {
  data: StudentDashboardOverview;
  isLoading: boolean;
  error: Error | null;
}

/**
 * @description Loads the Student dashboard overview once on mount. `data` always resolves to a
 * fully-shaped `StudentDashboardOverview` — starting as (and, on error, falling back to)
 * `EMPTY_STUDENT_DASHBOARD_OVERVIEW` — so every widget can render immediately in its empty state
 * rather than the page needing a null-check per section. Exposes `isLoading` in case a caller
 * wants a skeleton, and `error` for a network/server failure (expected until
 * `student/dashboard/overview` is implemented on the backend).
 */
export function useStudentDashboardOverview(): UseStudentDashboardOverviewResult {
  const [data, setData] = useState<StudentDashboardOverview>(EMPTY_STUDENT_DASHBOARD_OVERVIEW);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const controller = new AbortController();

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

    return () => controller.abort();
  }, []);

  return { data, isLoading, error };
}
