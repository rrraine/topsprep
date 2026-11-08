'use client';

import type { LibraryOverview } from '@topsprep/types';
import { useEffect, useState } from 'react';
import { EMPTY_LIBRARY_OVERVIEW, fetchLibraryOverview } from '../library-api';

export interface UseLibraryOverviewResult {
  data: LibraryOverview;
  isLoading: boolean;
  error: Error | null;
}

/**
 * @description Loads the Library overview once on mount — same shape/fallback convention as
 * `useStudyPlanOverview`. `data` always resolves to a fully-shaped `LibraryOverview`, starting
 * as (and, on error, falling back to) `EMPTY_LIBRARY_OVERVIEW`.
 */
export function useLibraryOverview(): UseLibraryOverviewResult {
  const [data, setData] = useState<LibraryOverview>(EMPTY_LIBRARY_OVERVIEW);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchLibraryOverview(controller.signal)
      .then((overview) => {
        setData(overview);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof Error ? caught : new Error('Failed to load library'));
        setData(EMPTY_LIBRARY_OVERVIEW);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, []);

  return { data, isLoading, error };
}
