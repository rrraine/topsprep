import type {
  NotificationIconKind,
  NotificationItem,
  NotificationsOverview,
} from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import { NOTIFICATIONS_OVERVIEW_ENDPOINT } from '../app/constants/notifications.constant';
import { API_BASE_URL } from './env';

const VALID_NOTIFICATION_ICONS = new Set<NotificationIconKind>([
  'streak',
  'countdown',
  'result',
  'tip',
  'reminder',
]);

/**
 * The all-empty overview every page's `NotificationBell` renders before the backend has any
 * notifications to report, and the shape backend devs should return from
 * `NOTIFICATIONS_OVERVIEW_ENDPOINT` once it exists.
 */
export const EMPTY_NOTIFICATIONS_OVERVIEW: NotificationsOverview = {
  items: [],
};

/**
 * @description Type guard for one `items` entry. `NotificationPanel` looks up `ICON_META[icon]`
 * with no fallback, so an unrecognized `icon` value would throw on destructure and crash the
 * header — a malformed entry is dropped from the list entirely rather than partially rendered.
 * @param value - One element of the raw `items` array.
 */
function isValidNotificationItem(value: unknown): value is NotificationItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<Record<keyof NotificationItem, unknown>>;

  return (
    typeof item.id === 'string' &&
    typeof item.title === 'string' &&
    typeof item.description === 'string' &&
    typeof item.timestampLabel === 'string' &&
    typeof item.isRead === 'boolean' &&
    typeof item.icon === 'string' &&
    VALID_NOTIFICATION_ICONS.has(item.icon as NotificationIconKind)
  );
}

/**
 * @description Narrows an unknown JSON value to a typed `NotificationsOverview`, defaulting to
 * an empty item list on anything missing/malformed.
 * @param raw - The parsed JSON body of the notifications overview response.
 */
function mapNotificationsOverviewResponse(raw: unknown): NotificationsOverview {
  const body = (raw ?? {}) as Partial<NotificationsOverview>;
  return {
    items: Array.isArray(body.items) ? body.items.filter(isValidNotificationItem) : [],
  };
}

/**
 * @description Fetches the student's notifications from the backend. Never throws on a
 * missing/malformed payload — callers get a fully-shaped, empty `NotificationsOverview` instead,
 * so `NotificationBell` can render its empty state. Still throws on a network failure or non-OK
 * response (including the expected 404 until `student/notifications/overview` is implemented).
 * @param signal - Optional `AbortSignal` to cancel the request, e.g. on component unmount.
 */
export async function fetchNotificationsOverview(
  signal?: AbortSignal,
): Promise<NotificationsOverview> {
  const response = await authorizedFetch(`${API_BASE_URL}${NOTIFICATIONS_OVERVIEW_ENDPOINT}`, {
    credentials: 'include',
    headers: { ...authHeader() },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch notifications overview: ${response.status}`);
  }

  const raw: unknown = await response.json();
  return mapNotificationsOverviewResponse(raw);
}
