'use client';

import type { SessionResultItemDetail } from '@topsprep/types';
import { useEffect, useState } from 'react';
import { fetchSessionResultItemDetail } from '../session-results-api';

export interface UseSessionResultItemResult {
  data: SessionResultItemDetail | null;
  isLoading: boolean;
  error: Error | null;
}

const key = (sessionId: string, index: number): string => `${sessionId}:${index}`;

/** @description Loads one question's read-only detail (Standards §6.18), re-fetching whenever
 *  `sessionId`/`index` changes (Previous/Next within the read-only view navigates to a new index
 *  on the same route, without remounting this hook). Resets `isLoading`/`error` by comparing the
 *  current key against the last one rendered — React's sanctioned "adjust state during render"
 *  pattern for resetting state when a prop changes (https://react.dev/learn/you-might-not-need-an-effect)
 *  — rather than calling `setState` synchronously inside the fetch effect. */
export function useSessionResultItem(sessionId: string, index: number): UseSessionResultItemResult {
  const [data, setData] = useState<SessionResultItemDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [loadedKey, setLoadedKey] = useState(() => key(sessionId, index));

  const currentKey = key(sessionId, index);
  if (loadedKey !== currentKey) {
    setLoadedKey(currentKey);
    setIsLoading(true);
    setError(null);
  }

  useEffect(() => {
    let cancelled = false;

    fetchSessionResultItemDetail(sessionId, index)
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setError(caught instanceof Error ? caught : new Error('Failed to load question detail'));
        setData(null);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sessionId, index]);

  return { data, isLoading, error };
}
