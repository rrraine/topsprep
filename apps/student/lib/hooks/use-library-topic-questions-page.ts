'use client';

import type { LibraryQuestion } from '@topsprep/types';
import { useCallback, useEffect, useState } from 'react';
import { LIBRARY_TOPIC_QUESTIONS_PAGE_SIZE } from '../../app/constants/library.constant';
import { fetchLibraryTopicQuestions } from '../library-api';

export interface UseLibraryTopicQuestionsPageResult {
  /** The rows on the current page. `null` while that page is loading. */
  items: LibraryQuestion[] | null;
  /** Every published item in the Topic, not just the current page. */
  total: number;
  /** The page currently shown (1-based). */
  page: number;
  /** How many pages exist, given `total` — always at least 1. */
  totalPages: number;
  isLoading: boolean;
  error: Error | null;
  /** Moves to the given page, clamped to `[1, totalPages]`. */
  goToPage: (page: number) => void;
}

/** The page loaded for one Topic, tagged with the topic and page so a stale result is never shown. */
interface LoadedPage {
  topicId: string;
  page: number;
  items: LibraryQuestion[];
  total: number;
  error: Error | null;
}

/**
 * @description Loads one server page of a Topic's question list at a time — the same real
 * pagination `useContentBankItemsPage` gives the Admin Content Bank table, only one page ever
 * fetched or held in memory. `topicId` doubles as the "should this fetch" switch: the Subtopic
 * card passes `null` while it's collapsed, or while a search/type filter is active (which keeps
 * showing the full in-memory list instead, since the filter already bounds it) — passing `null`
 * fetches nothing and returns an empty page immediately.
 * @param topicId - The open Topic's id, or `null` to fetch nothing.
 */
export function useLibraryTopicQuestionsPage(
  topicId: string | null,
): UseLibraryTopicQuestionsPageResult {
  const [page, setPage] = useState(1);
  const [loaded, setLoaded] = useState<LoadedPage | null>(null);

  // A newly-opened (or different) Topic starts over at page 1. Adjusted during render — React's
  // recommended way to reset state on a prop change — rather than in an effect, so a stale page
  // is never fetched or shown for a frame first.
  const [seenTopicId, setSeenTopicId] = useState(topicId);
  if (topicId !== seenTopicId) {
    setSeenTopicId(topicId);
    setPage(1);
  }

  const current = loaded?.topicId === topicId && loaded.page === page ? loaded : null;
  const total = current?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / LIBRARY_TOPIC_QUESTIONS_PAGE_SIZE));

  useEffect(() => {
    if (!topicId) return;
    const controller = new AbortController();

    fetchLibraryTopicQuestions(topicId, page, LIBRARY_TOPIC_QUESTIONS_PAGE_SIZE, controller.signal)
      .then((response) => {
        setLoaded({ topicId, page, items: response.items, total: response.total, error: null });
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        const error = caught instanceof Error ? caught : new Error('Failed to load questions');
        setLoaded({ topicId, page, items: [], total: 0, error });
      });

    return () => controller.abort();
  }, [topicId, page]);

  const goToPage = useCallback(
    (target: number): void => {
      setPage(Math.min(Math.max(1, target), totalPages));
    },
    [totalPages],
  );

  return {
    items: topicId ? (current?.items ?? null) : [],
    total,
    page,
    totalPages,
    isLoading: topicId !== null && current === null,
    error: current?.error ?? null,
    goToPage,
  };
}
