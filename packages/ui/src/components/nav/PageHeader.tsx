import type { NotificationItem } from '@topsprep/types';
import { NotificationBell } from '../notifications/NotificationBell';

export interface PageHeaderProps {
  title: string;
  subtitle: string;
  notificationItems: NotificationItem[];
  onMarkAllRead?: () => void;
  /** See `NotificationBellProps.onItemClick`. */
  onNotificationClick?: (item: NotificationItem) => void;
  /** Set when the notifications fetch itself failed. See `NotificationBellProps.hasError`. */
  notificationsHaveError?: boolean;
}

/**
 * @description Shared page header for top-level student pages that aren't the dashboard itself
 * (Study Plan, Practice Area, and future pages): a title + subtitle on the left and the shared
 * `NotificationBell` on the right. The dashboard page keeps its own bell inside `WelcomeGoalCard`
 * instead of this component (using `NotificationBell`'s `"inverted"` variant for its dark
 * background), since its header is the welcome hero rather than a plain title — but both open
 * the same `NotificationPanel`.
 * @param props - Page copy and the notification items/handler passed through to the bell.
 */
export function PageHeader({
  title,
  subtitle,
  notificationItems,
  onMarkAllRead,
  onNotificationClick,
  notificationsHaveError = false,
}: PageHeaderProps): React.JSX.Element {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex flex-col gap-1">
        <h1 className="text-[30px] font-bold tracking-[-0.02em] text-pb-ink">{title}</h1>
        <p className="mt-2.5 text-[13px] text-pb-muted">{subtitle}</p>
      </div>

      <NotificationBell
        items={notificationItems}
        onMarkAllRead={onMarkAllRead}
        onItemClick={onNotificationClick}
        hasError={notificationsHaveError}
        variant="pebble"
      />
    </div>
  );
}
