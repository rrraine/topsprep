import type { DashboardQuickStat } from '@topsprep/types';

export interface DashboardMiniStatCardProps {
  stat: DashboardQuickStat;
  onAction?: () => void;
}

/**
 * @description One bottom-row secondary stat (e.g. "Mock Exam Questions"): a label, a headline
 * value, and a sublabel with an optional "View →" text action alongside it. Purely presentational.
 * @param props - The quick-stat data and an optional handler for its action link.
 */
export function DashboardMiniStatCard({
  stat,
  onAction,
}: DashboardMiniStatCardProps): React.JSX.Element {
  return (
    <div className="w-full min-w-0 rounded-[22px] border border-pb-border bg-pb-surface px-[22px] py-5">
      <p className="truncate text-xs font-medium text-pb-muted">{stat.label}</p>
      <p className="truncate pt-1.5 text-[22px] leading-tight font-bold tracking-[-0.02em] text-pb-ink tabular-nums">
        {stat.value}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pt-1">
        <p className="min-w-0 truncate text-[11px] text-pb-muted">{stat.sublabel}</p>
        {stat.actionLabel ? (
          <button
            type="button"
            onClick={onAction}
            className="pb-hit shrink-0 text-[11px] font-semibold text-pb-ink transition-colors hover:text-pb-green-700"
          >
            {stat.actionLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
