/**
 * Notification routes, relative to `API_BASE_URL`. The Admin app has its own endpoints — the
 * notification content is role-specific even though the bell/panel component is shared.
 */
export const NOTIFICATIONS_OVERVIEW_ENDPOINT = '/admin/notifications/overview';
export const NOTIFICATIONS_READ_ALL_ENDPOINT = '/admin/notifications/read-all';

export function notificationReadEndpoint(notificationId: string): string {
  return `/admin/notifications/${encodeURIComponent(notificationId)}/read`;
}

/** How often an open page re-checks for new notifications (also re-checked on window focus). */
export const NOTIFICATIONS_POLL_INTERVAL_MS = 60_000;
