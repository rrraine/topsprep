'use client';

import type { PracticeAreaOverview } from '@topsprep/types';
import { useEffect, useState } from 'react';
import { EMPTY_PRACTICE_AREA_OVERVIEW, fetchPracticeAreaOverview } from '../practice-api';

export interface UsePracticeAreaOverviewResult {
  data: PracticeAreaOverview;
  isLoading: boolean;
  error: Error | null;
}

/**
 * @description Loads the Practice Area overview once on mount. `data` always resolves to a
 * fully-shaped `PracticeAreaOverview` — starting as (and, on error, falling back to)
 * `EMPTY_PRACTICE_AREA_OVERVIEW` — so the Recent Sessions list can render its empty state
 * immediately.
 */
export function usePracticeAreaOverview(): UsePracticeAreaOverviewResult {
  const [data, setData] = useState<PracticeAreaOverview>(EMPTY_PRACTICE_AREA_OVERVIEW);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchPracticeAreaOverview(controller.signal)
      .then((overview) => {
        setData(overview);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof Error ? caught : new Error('Failed to load practice area'));
        setData(EMPTY_PRACTICE_AREA_OVERVIEW);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, []);

  return { data, isLoading, error };
}
