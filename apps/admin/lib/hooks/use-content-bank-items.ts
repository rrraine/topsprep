'use client';

import type { ContentBankItem, ContentBankSort } from '@topsprep/types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchContentBankItems } from '../content-bank-api';

/** What the list is filtered, searched and sorted by. The server applies all three. */
export interface ContentBankListQuery {
  search: string;
  filters: Record<string, string[]>;
  sort: ContentBankSort;
}

export interface UseContentBankItemsResult {
  /** The rows loaded so far, in the server's order. `null` while a new query's first page loads. */
  items: ContentBankItem[] | null;
  /** Every row matching the query on the server, not just the ones loaded. */
  total: number;
  /** True while the first page of a new query loads (the table shows its skeleton). */
  isLoading: boolean;
  /** True while a following page loads. */
  isLoadingMore: boolean;
  error: Error | null;
  /** Loads the next page and appends it. */
  loadMore: () => void;
  /** Reloads the pages already shown in the background (no skeleton) — used after an add,
   *  import, status change or delete. */
  refetch: () => void;
}

/** The rows loaded for one query, tagged with the query so a stale result is never shown. */
interface LoadedList {
  key: string;
  items: ContentBankItem[];
  total: number;
  pages: number;
  error: Error | null;
}

/**
 * @description Loads the Content Bank list one server page at a time, accumulating pages as
 * `loadMore` is called ("Show more"). Used by the Preview sidebar, which browses one question at a
 * time and benefits from keeping earlier pages on screen. The main Content Bank table instead uses
 * `useContentBankItemsPage`, which fetches (and keeps) only one page at a time.
 * @param query - The search, filters and sort to apply on the server.
 */
export function useContentBankItems(query: ContentBankListQuery): UseContentBankItemsResult {
  const [loaded, setLoaded] = useState<LoadedList | null>(null);
  const [loadingMoreKey, setLoadingMoreKey] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  // `query` is a new object every render; the key is what actually says "the query changed".
  const queryKey = JSON.stringify(query);
  const current = loaded?.key === queryKey ? loaded : null;
  const currentPages = current?.pages ?? 1;

  // Read by the loading effect so a refetch re-reads as many pages as are on screen, without
  // making that effect re-run every time a page is appended. Declared first so it runs first.
  const pagesShown = useRef(1);
  useEffect(() => {
    pagesShown.current = currentPages;
  }, [currentPages]);

  useEffect(() => {
    const controller = new AbortController();
    const currentQuery = JSON.parse(queryKey) as ContentBankListQuery;
    const pagesToLoad = pagesShown.current;

    (async () => {
      let collected: ContentBankItem[] = [];
      let total = 0;
      let pages = 0;
      for (let page = 1; page <= pagesToLoad; page += 1) {
        const response = await fetchContentBankItems({ ...currentQuery, page }, controller.signal);
        collected = [...collected, ...response.items];
        total = response.total;
        pages = page;
        if (response.items.length === 0 || collected.length >= response.total) break;
      }
      setLoaded({ key: queryKey, items: collected, total, pages, error: null });
    })().catch((caught: unknown) => {
      if (controller.signal.aborted) return;
      const error = caught instanceof Error ? caught : new Error('Failed to load Content Bank');
      setLoaded({ key: queryKey, items: [], total: 0, pages: 1, error });
    });

    return () => controller.abort();
  }, [queryKey, reloadToken]);

  const loadMore = useCallback((): void => {
    if (!current || loadingMoreKey === queryKey) return;
    const currentQuery = JSON.parse(queryKey) as ContentBankListQuery;
    const nextPage = current.pages + 1;
    setLoadingMoreKey(queryKey);
    fetchContentBankItems({ ...currentQuery, page: nextPage })
      .then((response) => {
        setLoaded((previous) => {
          // The query changed (or a refetch landed) while this page was loading: drop it.
          if (!previous || previous.key !== queryKey || previous.pages !== nextPage - 1) {
            return previous;
          }
          const seen = new Set(previous.items.map((item) => item.id));
          return {
            ...previous,
            items: [...previous.items, ...response.items.filter((item) => !seen.has(item.id))],
            total: response.total,
            pages: nextPage,
          };
        });
      })
      .catch((caught: unknown) => {
        const error = caught instanceof Error ? caught : new Error('Failed to load more questions');
        setLoaded((previous) => (previous?.key === queryKey ? { ...previous, error } : previous));
      })
      .finally(() => setLoadingMoreKey((key) => (key === queryKey ? null : key)));
  }, [current, loadingMoreKey, queryKey]);

  const refetch = useCallback(() => setReloadToken((token) => token + 1), []);

  return {
    items: current?.items ?? null,
    total: current?.total ?? 0,
    isLoading: current === null,
    isLoadingMore: loadingMoreKey === queryKey,
    error: current?.error ?? null,
    loadMore,
    refetch,
  };
}
