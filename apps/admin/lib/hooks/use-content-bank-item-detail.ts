'use client';

import type { ContentBankItemDetail } from '@topsprep/types';
import { useCallback, useEffect, useState } from 'react';
import { fetchContentBankItem } from '../content-bank-api';

export interface UseContentBankItemDetailResult {
  /** The question in full, or `null` while it loads (or for a failed load, see `error`). */
  detail: ContentBankItemDetail | null;
  isLoading: boolean;
  error: string | null;
  /** Loads the question again (after a save). */
  reload: () => void;
}

/** What one request returned, tagged with the request so a late answer for another question is
 *  never shown. */
interface Loaded {
  key: string;
  detail: ContentBankItemDetail | null;
  error: string | null;
}

/**
 * @description Loads one Content Bank question in full for the Preview page. Choosing another
 * question starts a fresh load; `reload` re-reads the same one.
 * @param id - The question's id, or `null` when none is chosen yet.
 */
export function useContentBankItemDetail(id: string | null): UseContentBankItemDetailResult {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const requestKey = id ? `${id}:${attempt}` : null;

  useEffect(() => {
    if (!id || !requestKey) return;
    const controller = new AbortController();
    fetchContentBankItem(id, controller.signal)
      .then((detail) => setLoaded({ key: requestKey, detail, error: null }))
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setLoaded({
          key: requestKey,
          detail: null,
          error: caught instanceof Error ? caught.message : "Couldn't load this question.",
        });
      });
    return () => controller.abort();
  }, [id, requestKey]);

  const reload = useCallback(() => setAttempt((count) => count + 1), []);
  const current = loaded && loaded.key === requestKey ? loaded : null;

  return {
    detail: current?.detail ?? null,
    isLoading: requestKey !== null && current === null,
    error: current?.error ?? null,
    reload,
  };
}
