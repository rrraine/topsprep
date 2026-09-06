'use client';

import type { UserProfileDetail } from '@topsprep/types';
import { useEffect, useState } from 'react';
import { fetchUserProfileDetail } from '../user-profile-api';

export interface UseUserProfileResult {
  data: UserProfileDetail | null;
  isLoading: boolean;
  error: Error | null;
}

interface LoadState {
  /** The `userId` this result was loaded for — compared against the current `userId` argument to
   * derive `isLoading` during render instead of resetting it with a synchronous `setState` at the
   * top of the effect. */
  userId: string;
  data: UserProfileDetail | null;
  error: Error | null;
}

/**
 * @description Loads one student's Single User Profile detail once on mount (and whenever
 * `userId` changes). Exposes `isLoading` for the page's per-section skeletons and `error` for a
 * network/server failure — in the error case `data` stays `null` so every section falls back to
 * its own "no data yet" state instead of the page breaking.
 * @param userId - The student's id, from the `/user-management/[userId]` route param.
 */
export function useUserProfile(userId: string): UseUserProfileResult {
  const [state, setState] = useState<LoadState>({ userId, data: null, error: null });

  useEffect(() => {
    const controller = new AbortController();

    fetchUserProfileDetail(userId, controller.signal)
      .then((profile) => {
        setState({ userId, data: profile, error: null });
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          userId,
          data: null,
          error: caught instanceof Error ? caught : new Error('Failed to load user profile'),
        });
      });

    return () => controller.abort();
  }, [userId]);

  const isLoading = state.userId !== userId;
  return {
    data: isLoading ? null : state.data,
    isLoading,
    error: isLoading ? null : state.error,
  };
}
