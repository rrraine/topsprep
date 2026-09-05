/**
 * Path of the shared notifications endpoint, relative to `API_BASE_URL`. Not yet implemented on
 * the backend, so requests currently 404 and the panel falls back to an empty list. See
 * `NotificationsOverview` in `@topsprep/types` for the exact response shape backend devs should
 * target — the Student app has its own equivalent endpoint/constant, since notification
 * *content* is role-specific even though the panel component is shared.
 */
export const NOTIFICATIONS_OVERVIEW_ENDPOINT = '/admin/notifications/overview';
