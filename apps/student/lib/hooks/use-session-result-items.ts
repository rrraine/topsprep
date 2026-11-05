'use client';

import { useQueries } from '@tanstack/react-query';
import type { SessionResultItemDetail } from '@topsprep/types';
import { fetchSessionResultItemDetail } from '../session-results-api';

export interface UseSessionResultItemsResult {
  /** Keyed by the item's 1-based results index; missing while that one is still loading. */
  detailsByIndex: ReadonlyMap<number, SessionResultItemDetail>;
  isLoading: boolean;
  error: Error | null;
}

/**
 * @description Loads the review detail for several Results questions at once — the review page's
 * scrolling "full run" view shows every question, and the one-at-a-time view reuses the same
 * cache. Each index is its own query, so moving between them never refetches one already loaded.
 * @param sessionId - The completed session.
 * @param indexes - 1-based results indexes to load.
 */
export function useSessionResultItems(
  sessionId: string,
  indexes: readonly number[],
): UseSessionResultItemsResult {
  const results = useQueries({
    queries: indexes.map((index) => ({
      queryKey: ['session-result-item', sessionId, index],
      queryFn: () => fetchSessionResultItemDetail(sessionId, index),
      staleTime: Infinity,
    })),
  });

  const detailsByIndex = new Map<number, SessionResultItemDetail>();
  results.forEach((result, position) => {
    const index = indexes[position];
    if (result.data && index !== undefined) detailsByIndex.set(index, result.data);
  });
  const failed = results.find((result) => result.error);

  return {
    detailsByIndex,
    isLoading: results.some((result) => result.isPending),
    error: failed?.error ?? null,
  };
}
