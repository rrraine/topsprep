import { BellIcon } from '../icons/BellIcon';

export interface PageHeaderProps {
  title: string;
  subtitle: string;
  notificationCount: number;
  onNotificationsClick?: () => void;
}

/**
 * @description Shared page header for top-level student pages that aren't the dashboard itself
 * (Study Plan, Practice Area, and future pages): a title + subtitle on the left and a
 * notification bell on the right, badge only shown when `notificationCount > 0`. The dashboard
 * page keeps its own bell inside `WelcomeGoalCard` instead of this component, since its header is
 * the welcome hero rather than a plain title.
 * @param props - Page copy and notification state.
 */
export function PageHeader({
  title,
  subtitle,
  notificationCount,
  onNotificationsClick,
}: PageHeaderProps): React.JSX.Element {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-bold text-[#101828]">{title}</h1>
        <p className="text-sm text-[#6a7282]">{subtitle}</p>
      </div>

      <button
        type="button"
        onClick={onNotificationsClick}
        aria-label="Notifications"
        className="relative flex size-10 shrink-0 items-center justify-center rounded-full border border-[#e5e7eb] bg-white text-[#6a7282] hover:bg-[#f9fafb]"
      >
        <BellIcon className="size-[18px]" />
        {notificationCount > 0 ? (
          <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-[#ef4444] text-[10px] font-bold text-white">
            {notificationCount > 9 ? '9+' : notificationCount}
          </span>
        ) : null}
      </button>
    </div>
  );
}
