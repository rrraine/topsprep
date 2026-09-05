'use client';

import type { NotificationsOverview } from '@topsprep/types';
import { useEffect, useState } from 'react';
import { EMPTY_NOTIFICATIONS_OVERVIEW, fetchNotificationsOverview } from '../notifications-api';

export interface UseNotificationsOverviewResult {
  data: NotificationsOverview;
  isLoading: boolean;
  error: Error | null;
  /**
   * Optimistically marks every loaded notification as read. A no-op when `data.items` is empty
   * (the current default, since the backend endpoint doesn't exist yet).
   */
  markAllRead: () => void;
}

/**
 * @description Loads the shared notifications overview once on mount. `data` always resolves to
 * a fully-shaped `NotificationsOverview` — starting as (and, on error, falling back to)
 * `EMPTY_NOTIFICATIONS_OVERVIEW` — so `NotificationBell`/`NotificationPanel` can render their
 * empty state immediately. Mirrors the Student app's equivalent hook; kept as a separate copy
 * since notification content/source is role-specific even though the panel component is shared.
 */
export function useNotificationsOverview(): UseNotificationsOverviewResult {
  const [data, setData] = useState<NotificationsOverview>(EMPTY_NOTIFICATIONS_OVERVIEW);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchNotificationsOverview(controller.signal)
      .then((overview) => {
        setData(overview);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof Error ? caught : new Error('Failed to load notifications'));
        setData(EMPTY_NOTIFICATIONS_OVERVIEW);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, []);

  function markAllRead(): void {
    setData((previous) => ({
      items: previous.items.map((item) => ({ ...item, isRead: true })),
    }));
  }

  return { data, isLoading, error, markAllRead };
}
