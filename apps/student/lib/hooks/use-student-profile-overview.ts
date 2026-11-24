'use client';

import type { StudentProfileOverview } from '@topsprep/types';
import { useEffect, useState } from 'react';
import { EMPTY_STUDENT_PROFILE_OVERVIEW, fetchStudentProfileOverview } from '../profile-api';

export interface UseStudentProfileOverviewResult {
  data: StudentProfileOverview;
  isLoading: boolean;
  error: Error | null;
  /** Re-runs the load after a failure. */
  retry: () => void;
}

/**
 * @description Loads the Student profile overview once on mount. `data` always resolves to a
 * fully-shaped `StudentProfileOverview` — starting as (and, on error, falling back to)
 * `EMPTY_STUDENT_PROFILE_OVERVIEW` — so the header and Personal Information form can render
 * immediately with sensible empty values.
 */
export function useStudentProfileOverview(): UseStudentProfileOverviewResult {
  const [data, setData] = useState<StudentProfileOverview>(EMPTY_STUDENT_PROFILE_OVERVIEW);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    fetchStudentProfileOverview(controller.signal)
      .then((overview) => {
        setData(overview);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof Error ? caught : new Error('Failed to load profile'));
        setData(EMPTY_STUDENT_PROFILE_OVERVIEW);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [attempt]);

  function retry(): void {
    setIsLoading(true);
    setError(null);
    setAttempt((count) => count + 1);
  }

  return { data, isLoading, error, retry };
}
