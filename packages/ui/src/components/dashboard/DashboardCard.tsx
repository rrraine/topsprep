import type { ReactNode } from 'react';

export interface DashboardCardProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Controls shown on the header's right, e.g. filter pills. Rendered after `actionLabel`. */
  headerContent?: ReactNode;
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
  headerContent,
  children,
  className = '',
}: DashboardCardProps): React.JSX.Element {
  return (
    <div
      className={`w-full min-w-0 rounded-[22px] border border-pb-border bg-pb-surface px-5 py-5 sm:px-[26px] sm:py-6 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-3">
        <div className="min-w-0">
          <h2 className="truncate text-[17px] font-bold tracking-[-0.01em] text-pb-ink">{title}</h2>
          {subtitle ? (
            <p className="mt-1 text-xs leading-relaxed text-pb-muted text-pretty">{subtitle}</p>
          ) : null}
        </div>
        {actionLabel ? (
          <button
            type="button"
            onClick={onAction}
            className="pb-hit shrink-0 text-xs font-semibold text-pb-ink transition-colors hover:text-pb-green-700"
          >
            {actionLabel}
          </button>
        ) : null}
        {headerContent}
      </div>
      <div className="min-w-0 pt-5">{children}</div>
    </div>
  );
}
