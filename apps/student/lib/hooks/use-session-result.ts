'use client';

import type { SessionResult } from '@topsprep/types';
import { useEffect, useState } from 'react';
import { fetchSessionResult } from '../session-results-api';

export interface UseSessionResultResult {
  data: SessionResult | null;
  isLoading: boolean;
  error: Error | null;
}

/** @description Loads one session's Results data once on mount. Unlike the overview hooks
 *  (Study Plan, Library), there's no sensible "empty" fallback for a single session that failed
 *  to load — `data` stays `null` and the page shows its own error state. */
export function useSessionResult(sessionId: string): UseSessionResultResult {
  const [data, setData] = useState<SessionResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchSessionResult(sessionId)
      .then((result) => {
        if (cancelled) return;
        setData(result);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setError(caught instanceof Error ? caught : new Error('Failed to load session results'));
        setData(null);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  return { data, isLoading, error };
}
