'use client';

import type { StudyPlanOverview } from '@topsprep/types';
import { useEffect, useState } from 'react';
import { EMPTY_STUDY_PLAN_OVERVIEW, fetchStudyPlanOverview } from '../study-plan-api';

export interface UseStudyPlanOverviewResult {
  data: StudyPlanOverview;
  isLoading: boolean;
  error: Error | null;
}

/**
 * @description Loads the Study Plan overview once on mount. `data` always resolves to a
 * fully-shaped `StudyPlanOverview` — starting as (and, on error, falling back to)
 * `EMPTY_STUDY_PLAN_OVERVIEW` — so every widget can render immediately in its empty state.
 */
export function useStudyPlanOverview(): UseStudyPlanOverviewResult {
  const [data, setData] = useState<StudyPlanOverview>(EMPTY_STUDY_PLAN_OVERVIEW);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchStudyPlanOverview(controller.signal)
      .then((overview) => {
        setData(overview);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof Error ? caught : new Error('Failed to load study plan'));
        setData(EMPTY_STUDY_PLAN_OVERVIEW);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, []);

  return { data, isLoading, error };
}
