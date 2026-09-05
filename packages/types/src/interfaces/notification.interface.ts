export type NotificationIconKind = 'streak' | 'countdown' | 'result' | 'tip' | 'reminder';

/**
 * One row in the shared notification panel (`NotificationBell`/`NotificationPanel` in
 * `@topsprep/ui`). Shared between the Student and Admin apps — each app owns its own
 * notification *content* and data source, but both render the same shape through the same
 * component.
 */
export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  /** Pre-formatted relative time, e.g. "Just now", "1 hour ago", "Yesterday". */
  timestampLabel: string;
  isRead: boolean;
  icon: NotificationIconKind;
}

/**
 * Payload for the shared notification panel. Empty (`items: []`) until each app's backend starts
 * generating real notifications in a later sprint (Sprint 3–4 per TOPS-Adhoc Adhoc-S17) — see
 * `EMPTY_NOTIFICATIONS_OVERVIEW` in each app's `lib/notifications-api.ts`. Unread/read counts are
 * derived from `items` by the panel itself rather than duplicated here, so there's no way for the
 * two to drift out of sync.
 */
export interface NotificationsOverview {
  items: NotificationItem[];
}
