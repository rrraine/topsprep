'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NotificationItem, NotificationsOverview } from '@topsprep/types';
import { useToast } from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { NOTIFICATIONS_POLL_INTERVAL_MS } from '../../app/constants/notifications.constant';
import {
  EMPTY_NOTIFICATIONS_OVERVIEW,
  fetchNotificationsOverview,
  markAllNotificationsRead,
  markNotificationRead,
} from '../notifications-api';

const NOTIFICATIONS_QUERY_KEY = ['notifications'] as const;

export interface UseNotificationsOverviewResult {
  data: NotificationsOverview;
  isLoading: boolean;
  error: Error | null;
  /** Marks every notification read — optimistic, rolled back if the request fails. */
  markAllRead: () => void;
  /** Marks the notification read and opens its `href`, if it has one. */
  openItem: (item: NotificationItem) => void;
}

function setAllRead(
  overview: NotificationsOverview | undefined,
  isTarget: (item: NotificationItem) => boolean,
): NotificationsOverview | undefined {
  return overview
    ? { items: overview.items.map((item) => (isTarget(item) ? { ...item, isRead: true } : item)) }
    : overview;
}

/**
 * @description The header bell's data, shared by every page through one TanStack Query cache entry
 * — so reading a notification on one page shows as read on the next. Polls every minute and on
 * window focus while a page is open, and shows a toast when a new unread notification arrives
 * (in-browser only; nothing is emailed or pushed). `data` is always a fully-shaped overview, empty
 * until the first fetch resolves or when it fails.
 */
export function useNotificationsOverview(): UseNotificationsOverviewResult {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    queryFn: ({ signal }) => fetchNotificationsOverview(signal),
    refetchInterval: NOTIFICATIONS_POLL_INTERVAL_MS,
    refetchOnWindowFocus: true,
    staleTime: NOTIFICATIONS_POLL_INTERVAL_MS / 2,
    retry: 1,
  });

  // Toast notifications that arrive while the page is open. The first data this hook sees (often
  // straight from cache on navigation) only seeds the "already seen" set.
  const seenIdsRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!query.data) return;
    const seen = seenIdsRef.current;
    seenIdsRef.current = new Set(query.data.items.map((item) => item.id));
    if (!seen) return;
    const arrived = query.data.items.filter((item) => !item.isRead && !seen.has(item.id));
    const [first] = arrived;
    if (arrived.length === 1 && first) {
      const href = first.href;
      toast.info(first.description, {
        title: first.title,
        // e.g. "Your Mock Exam report is ready" → its result page — any notification with a
        // destination (`notification-rules.util.ts`) gets the same click-through, not just this
        // one kind.
        action: href ? { label: 'View', onClick: () => router.push(href) } : undefined,
      });
    } else if (arrived.length > 1) {
      toast.info('Open the bell to see them.', { title: `${arrived.length} new notifications` });
    }
  }, [query.data, toast, router]);

  const optimistic = async (
    isTarget: (item: NotificationItem) => boolean,
  ): Promise<{ previous: NotificationsOverview | undefined }> => {
    await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
    const previous = queryClient.getQueryData<NotificationsOverview>(NOTIFICATIONS_QUERY_KEY);
    queryClient.setQueryData<NotificationsOverview>(NOTIFICATIONS_QUERY_KEY, (current) =>
      setAllRead(current, isTarget),
    );
    return { previous };
  };
  const rollback = (
    _error: unknown,
    _variables: unknown,
    context: { previous: NotificationsOverview | undefined } | undefined,
  ): void => {
    if (context?.previous) {
      queryClient.setQueryData(NOTIFICATIONS_QUERY_KEY, context.previous);
    }
  };

  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onMutate: () => optimistic(() => true),
    onError: rollback,
  });

  const markOneMutation = useMutation({
    mutationFn: markNotificationRead,
    onMutate: (notificationId: string) => optimistic((item) => item.id === notificationId),
    onError: rollback,
  });

  return {
    data: query.data ?? EMPTY_NOTIFICATIONS_OVERVIEW,
    isLoading: query.isPending,
    error: query.error,
    markAllRead: () => {
      if (query.data?.items.some((item) => !item.isRead)) markAllMutation.mutate();
    },
    openItem: (item) => {
      if (!item.isRead) markOneMutation.mutate(item.id);
      if (item.href) router.push(item.href);
    },
  };
}
