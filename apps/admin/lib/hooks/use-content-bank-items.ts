'use client';

import type { ContentBankItem, ContentBankListResponse } from '@topsprep/types';
import { useCallback, useEffect, useState } from 'react';
import { fetchContentBankItems } from '../content-bank-api';

export interface UseContentBankItemsResult {
  data: ContentBankListResponse | null;
  isLoading: boolean;
  error: Error | null;
  /** Re-runs the fetch — used after a successful Add Question submit. */
  refetch: () => void;
  /** Prepends `items` to the current list and bumps `total` to match, without a round trip.
   * `admin/content-bank/items` has no create route yet (`content-bank-api.ts`'s `createContentBankItem`
   * always throws), so a `refetch()` after a create attempt can never show what was just added —
   * the Import CSV flow uses this instead so the table reflects an import immediately rather than
   * silently doing nothing until the backend ships. */
  addLocalItems: (items: ContentBankItem[]) => void;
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

  const addLocalItems = useCallback((items: ContentBankItem[]) => {
    if (items.length === 0) return;
    setData((prev) => {
      const base = prev ?? EMPTY_RESPONSE;
      return { items: [...items, ...base.items], total: base.total + items.length };
    });
  }, []);

  return { data, isLoading, error, refetch, addLocalItems };
}
