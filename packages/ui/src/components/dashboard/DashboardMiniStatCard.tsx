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
    <div className="w-full min-w-0 rounded-xl border-[0.6px] border-[#f3f4f6] bg-white p-4">
      <p className="truncate text-xs text-[#99a1af]">{stat.label}</p>
      <p className="font-heading truncate pt-1 text-2xl font-bold text-[#101828]">{stat.value}</p>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pt-1">
        <p className="min-w-0 truncate text-[11px] text-[#99a1af]">{stat.sublabel}</p>
        {stat.actionLabel ? (
          <button
            type="button"
            onClick={onAction}
            className="shrink-0 text-[11px] font-medium text-[#f5b731] hover:underline"
          >
            {stat.actionLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
