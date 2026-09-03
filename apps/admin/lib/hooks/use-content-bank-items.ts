'use client';

import type { ContentBankListResponse } from '@topsprep/types';
import { useEffect, useState } from 'react';
import { fetchContentBankItems } from '../content-bank-api';

export interface UseContentBankItemsResult {
  data: ContentBankListResponse | null;
  isLoading: boolean;
  error: Error | null;
}

const EMPTY_RESPONSE: ContentBankListResponse = { items: [], total: 0 };

/**
 * @description Loads the Content Bank item list once on mount. Exposes `isLoading` for the
 * table's skeleton and `error` for a network/server failure — in the error case `data` still
 * resolves to an empty response so the table falls back to its own "no data yet" state instead of
 * the page breaking.
 */
export function useContentBankItems(): UseContentBankItemsResult {
  const [data, setData] = useState<ContentBankListResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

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
  }, []);

  return { data, isLoading, error };
}
