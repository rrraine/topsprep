import type { ReactNode } from 'react';

export interface DashboardCardProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  children: ReactNode;
  className?: string;
}

/**
 * @description Shared white card shell for the dashboard's chart/list sections: a title +
 * subtitle on the left, an optional "View all →"-style text action on the right, and a content
 * slot below. Purely presentational — the chart, list, or empty state is passed in as children.
 * @param props - Header text, optional action, and the section's content.
 */
export function DashboardCard({
  title,
  subtitle,
  actionLabel,
  onAction,
  children,
  className = '',
}: DashboardCardProps): React.JSX.Element {
  return (
    <div
      className={`w-full min-w-0 rounded-xl border-[0.6px] border-[#f3f4f6] bg-white p-5 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <p className="font-heading truncate text-sm font-semibold text-[#101828]">{title}</p>
          {subtitle ? <p className="truncate text-xs text-[#99a1af]">{subtitle}</p> : null}
        </div>
        {actionLabel ? (
          <button
            type="button"
            onClick={onAction}
            className="shrink-0 text-xs font-medium text-[#f5b731] hover:underline"
          >
            {actionLabel}
          </button>
        ) : null}
      </div>
      <div className="min-w-0 pt-4">{children}</div>
    </div>
  );
}
