import type { UserProfileWeeklyActivity } from '@topsprep/types';
import { DashboardCard } from '../dashboard/DashboardCard';

export interface UserProfileWeeklyActivityCardProps {
  weeklyActivity: UserProfileWeeklyActivity[];
}

/**
 * @description "Weekly Activity" card: one horizontal bar per week, sized relative to that week's
 * session count against the busiest week in the list (Figma's own mock renders every bar at full
 * width, which doesn't actually convey volume — this scales them for real).
 * @param props - The weeks to list, in chronological order.
 */
export function UserProfileWeeklyActivityCard({
  weeklyActivity,
}: UserProfileWeeklyActivityCardProps): React.JSX.Element {
  const maxSessions = Math.max(1, ...weeklyActivity.map((week) => week.sessionCount));

  return (
    <DashboardCard title="Weekly Activity">
      <div className="flex flex-col gap-3">
        {weeklyActivity.map((week) => (
          <div key={week.week} className="flex items-center gap-2">
            <span className="w-12 shrink-0 text-[11px] text-pb-muted">Wk {week.week}</span>
            <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-pb-surface-3">
              <div
                className="h-full rounded-full bg-pb-green-500"
                style={{ width: `${(week.sessionCount / maxSessions) * 100}%` }}
              />
            </div>
            <span className="w-24 shrink-0 text-right text-[11px] text-pb-muted">
              {week.sessionCount} sessions{week.examScore !== null ? ` · ${week.examScore}` : ''}
            </span>
          </div>
        ))}
      </div>
    </DashboardCard>
  );
}
