'use client';

import { NotificationBell } from '@topsprep/ui';
import { useNotificationsOverview } from '../../lib/hooks/use-notifications-overview';

/**
 * @description The Admin header bell, wired to `useNotificationsOverview` — one shared, polled
 * notification list across every Admin page. Clicking a notification marks it read and opens it.
 */
export function AdminNotificationBell(): React.JSX.Element {
  const { data, markAllRead, openItem, error } = useNotificationsOverview();

  return (
    <NotificationBell
      items={data.items}
      onMarkAllRead={markAllRead}
      onItemClick={openItem}
      hasError={Boolean(error)}
    />
  );
}
