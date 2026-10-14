import type {
  NotificationIconKind,
  NotificationItem,
  NotificationsOverview,
} from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import {
  NOTIFICATIONS_OVERVIEW_ENDPOINT,
  NOTIFICATIONS_READ_ALL_ENDPOINT,
  notificationReadEndpoint,
} from '../app/constants/notifications.constant';
import { API_BASE_URL } from './env';

const VALID_NOTIFICATION_ICONS = new Set<NotificationIconKind>([
  'streak',
  'countdown',
  'result',
  'tip',
  'reminder',
  'content',
  'account',
  'alert',
]);

/**
 * The all-empty overview every page's `NotificationBell` renders before the first fetch resolves
 * (or when it fails).
 */
export const EMPTY_NOTIFICATIONS_OVERVIEW: NotificationsOverview = {
  items: [],
};

/**
 * @description Type guard for one `items` entry. `NotificationPanel` looks up `ICON_META[icon]`,
 * so an unrecognized `icon` value is dropped here rather than rendered — a malformed entry is
 * removed from the list entirely. `href` must be an in-app path (leading `/`), never an external
 * URL.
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
    VALID_NOTIFICATION_ICONS.has(item.icon as NotificationIconKind) &&
    (item.href === null || (typeof item.href === 'string' && item.href.startsWith('/'))) &&
    typeof item.occurredAt === 'string'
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
 * @description Fetches the student's notifications (`GET /student/notifications/overview`). The
 * backend refreshes them from current data on read, at most once a minute. Never throws on a
 * malformed payload — callers get a fully-shaped `NotificationsOverview` — but does throw on a
 * network failure or non-OK response.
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

/** @description Marks one notification read (`PATCH …/notifications/:id/read`). */
export async function markNotificationRead(notificationId: string): Promise<void> {
  const response = await authorizedFetch(
    `${API_BASE_URL}${notificationReadEndpoint(notificationId)}`,
    { method: 'PATCH', credentials: 'include', headers: { ...authHeader() } },
  );
  if (!response.ok) throw new Error(`Failed to mark notification read: ${response.status}`);
}

/** @description Marks every notification read (`POST …/notifications/read-all`). */
export async function markAllNotificationsRead(): Promise<void> {
  const response = await authorizedFetch(`${API_BASE_URL}${NOTIFICATIONS_READ_ALL_ENDPOINT}`, {
    method: 'POST',
    credentials: 'include',
    headers: { ...authHeader() },
  });
  if (!response.ok) throw new Error(`Failed to mark notifications read: ${response.status}`);
}
