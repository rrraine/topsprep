'use client';

import type { UserManagementListResponse } from '@topsprep/types';
import { useEffect, useState } from 'react';
import { fetchUserManagementList } from '../user-management-api';

export interface UseUserManagementResult {
  data: UserManagementListResponse | null;
  isLoading: boolean;
  error: Error | null;
}

const EMPTY_RESPONSE: UserManagementListResponse = {
  users: [],
  total: 0,
  stats: { totalUsers: 0, activeLast48h: 0 },
};

/**
 * @description Loads the User Management list once on mount. Exposes `isLoading` for the table's
 * skeleton and `error` for a network/server failure — in the error case `data` still resolves to
 * an empty response so the page falls back to its own "no data yet" state instead of breaking.
 */
export function useUserManagement(): UseUserManagementResult {
  const [data, setData] = useState<UserManagementListResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchUserManagementList(controller.signal)
      .then((response) => {
        setData(response);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof Error ? caught : new Error('Failed to load User Management'));
        setData(EMPTY_RESPONSE);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, []);

  return { data, isLoading, error };
}
