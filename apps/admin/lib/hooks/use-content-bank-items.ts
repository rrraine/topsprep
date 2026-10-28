'use client';

import type { ContentBankListResponse } from '@topsprep/types';
import { useCallback, useEffect, useState } from 'react';
import { fetchContentBankItems } from '../content-bank-api';

export interface UseContentBankItemsResult {
  data: ContentBankListResponse | null;
  isLoading: boolean;
  error: Error | null;
  /** Re-runs the fetch in the background (the current rows stay up, no skeleton) — used after an
   *  add, import, status change or delete. */
  refetch: () => void;
}

const EMPTY_RESPONSE: ContentBankListResponse = { items: [], total: 0 };

/**
 * @description Loads the Content Bank item list on mount and on demand via `refetch`. Exposes
 * `isLoading` for the table's skeleton and `error` for a network/server failure — in the error
 * case `data` still resolves to an empty response so the table falls back to its own "no data yet"
 * state instead of the page breaking.
 */
export function useContentBankItems(): UseContentBankItemsResult {
  const [data, setData] = useState<ContentBankListResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    fetchContentBankItems(controller.signal)
      .then((response) => {
        setData(response);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof Error ? caught : new Error('Failed to load Content Bank'));
        setData(EMPTY_RESPONSE);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [reloadToken]);

  const refetch = useCallback(() => setReloadToken((token) => token + 1), []);

  return { data, isLoading, error, refetch };
}
