/**
 * Icon shown beside a notification. `content` (new practice items), `account` (new students) and
 * `alert` (something an admin should look at) are admin-facing; the rest are shared. `streak` is
 * kept for compatibility but nothing generates it — study reminders never streak-shame (design
 * rule #1).
 */
export type NotificationIconKind =
  'streak' | 'countdown' | 'result' | 'tip' | 'reminder' | 'content' | 'account' | 'alert';

/**
 * One row in the shared notification panel (`NotificationBell`/`NotificationPanel` in
 * `@topsprep/ui`). Shared between the Student and Admin apps — each app has its own endpoint and
 * notification content, but both render the same shape through the same component.
 */
export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  /** Pre-formatted relative time, e.g. "Just now", "1 hour ago", "Yesterday". */
  timestampLabel: string;
  isRead: boolean;
  icon: NotificationIconKind;
  /** In-app route opened when the notification is clicked, or `null` when there's nowhere to go. */
  href: string | null;
  /** When the underlying event happened (ISO 8601) — the list is newest first. */
  occurredAt: string;
}

/**
 * Payload of `GET /student/notifications/overview` and `GET /admin/notifications/overview`: the
 * user's latest notifications, newest first. Unread/read counts are derived from `items` by the
 * panel itself rather than duplicated here, so the two can't drift out of sync.
 */
export interface NotificationsOverview {
  items: NotificationItem[];
}
