import type { DashboardChartPoint, UserProfileScoreHistoryEntry } from '@topsprep/types';
import { DashboardCard } from '../dashboard/DashboardCard';
import { DashboardLineChart } from '../dashboard/DashboardLineChart';

export interface UserProfileScoreTrajectoryCardProps {
  scoreTrajectory: DashboardChartPoint[];
  scoreHistory: UserProfileScoreHistoryEntry[];
}

/**
 * @description "Score Trajectory" card: mock exam results over time, reusing the dashboard's
 * `DashboardLineChart` (same area-chart-with-tooltip component the User Growth chart uses) plus a
 * short list of the most recent results with their point-over-point delta beneath it.
 * @param props - The chart's full point series and the trailing history list shown below it.
 */
export function UserProfileScoreTrajectoryCard({
  scoreTrajectory,
  scoreHistory,
}: UserProfileScoreTrajectoryCardProps): React.JSX.Element {
  return (
    <DashboardCard title="Score Trajectory" subtitle="Mock exam results over time">
      <DashboardLineChart points={scoreTrajectory} />

      <div className="flex flex-col divide-y divide-[#f9fafb] pt-2">
        {scoreHistory.map((entry) => (
          <div key={entry.label} className="flex items-center justify-between py-1.5">
            <span className="text-xs text-[#4a5565]">{entry.label}</span>
            <span className="flex items-center gap-2.5">
              {entry.delta !== null ? (
                <span className="text-xs font-medium text-[#16a34a]">
                  {entry.delta >= 0 ? '+' : ''}
                  {entry.delta}
                </span>
              ) : null}
              <span className="text-sm font-semibold text-[#101828]">{entry.score}</span>
            </span>
          </div>
        ))}
      </div>
    </DashboardCard>
  );
}
