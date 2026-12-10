'use client';

import type { ContentBankItem, ContentBankSort } from '@topsprep/types';
import { useCallback, useEffect, useState } from 'react';
import { CONTENT_BANK_PAGE_SIZE } from '../../app/constants/content-bank.constant';
import { fetchContentBankItems } from '../content-bank-api';

/** What the list is filtered, searched and sorted by. The server applies all three. */
export interface ContentBankListQuery {
  search: string;
  filters: Record<string, string[]>;
  sort: ContentBankSort;
}

export interface UseContentBankItemsPageResult {
  /** The rows on the current page. `null` while that page is loading. */
  items: ContentBankItem[] | null;
  /** Every row matching the query on the server, not just the current page. */
  total: number;
  /** The page currently shown (1-based). */
  page: number;
  /** How many pages exist for this query, given `total` — always at least 1. */
  totalPages: number;
  isLoading: boolean;
  error: Error | null;
  /** Moves to the given page, clamped to `[1, totalPages]`. */
  goToPage: (page: number) => void;
  /** Reloads the current page in the background (no skeleton) — used after an add, import,
   *  status change or delete. */
  refetch: () => void;
}

/** The page loaded for one query, tagged with the query and page so a stale result is never shown. */
interface LoadedPage {
  key: string;
  page: number;
  items: ContentBankItem[];
  total: number;
  error: Error | null;
}

/**
 * @description Loads one server page of the Content Bank list at a time — true pagination, not an
 * accumulating "Show more": only the page on screen is ever fetched or held in memory, which keeps
 * the request (and the render) cheap regardless of how large the bank gets. A new `query` starts
 * over at page 1 with the skeleton; `goToPage` fetches a different page; `refetch` re-reads the
 * current page in the background so the admin keeps their place. On a failure `items` falls back to
 * empty so the table shows its own empty state instead of the page breaking.
 * @param query - The search, filters and sort to apply on the server.
 */
export function useContentBankItemsPage(
  query: ContentBankListQuery,
): UseContentBankItemsPageResult {
  const [page, setPage] = useState(1);
  const [loaded, setLoaded] = useState<LoadedPage | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  // `query` is a new object every render; the key is what actually says "the query changed".
  const queryKey = JSON.stringify(query);

  // A new query starts over at page 1 rather than keeping whatever page the old query was on.
  // Adjusted during render (React's recommended way to reset state on a prop change) rather than
  // in an effect, so the stale page is never fetched or shown for a frame first.
  const [seenQueryKey, setSeenQueryKey] = useState(queryKey);
  if (queryKey !== seenQueryKey) {
    setSeenQueryKey(queryKey);
    setPage(1);
  }

  const current = loaded?.key === queryKey && loaded.page === page ? loaded : null;
  const total = current?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / CONTENT_BANK_PAGE_SIZE));

  useEffect(() => {
    const controller = new AbortController();
    const currentQuery = JSON.parse(queryKey) as ContentBankListQuery;

    fetchContentBankItems({ ...currentQuery, page }, controller.signal)
      .then((response) => {
        setLoaded({
          key: queryKey,
          page,
          items: response.items,
          total: response.total,
          error: null,
        });
        // The page an admin was on can outlive its data (e.g. the last item on the last page was
        // just deleted) — land on the new last page instead of showing an empty one.
        const newTotalPages = Math.max(1, Math.ceil(response.total / CONTENT_BANK_PAGE_SIZE));
        if (page > newTotalPages) setPage(newTotalPages);
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        const error = caught instanceof Error ? caught : new Error('Failed to load Content Bank');
        setLoaded({ key: queryKey, page, items: [], total: 0, error });
      });

    return () => controller.abort();
  }, [queryKey, page, reloadToken]);

  const goToPage = useCallback(
    (target: number): void => {
      setPage(Math.min(Math.max(1, target), totalPages));
    },
    [totalPages],
  );

  const refetch = useCallback(() => setReloadToken((token) => token + 1), []);

  return {
    items: current?.items ?? null,
    total,
    page,
    totalPages,
    isLoading: current === null,
    error: current?.error ?? null,
    goToPage,
    refetch,
  };
}
